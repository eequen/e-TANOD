using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;
using BackendApi.Data;
using BackendApi.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace BackendApi.Services;

/// <summary>
/// Delivers push notifications through Expo's push service, which forwards
/// messages to FCM for installed builds — no third-party account or API key
/// needed. Used for published bulletins, responder assignments, and report
/// status changes so residents are reached even when the app is closed.
/// Every send is best-effort: failures are logged and the in-app feed stays
/// the source of truth.
/// </summary>
public sealed class PushNotificationService
{
    public const string ExpoPushUrl = "https://exp.host/--/api/v2/push/send";

    /// <summary>Android channel created by the app at startup.</summary>
    private const string ChannelId = "etanod-alerts";

    private static readonly TimeSpan SendTimeout = TimeSpan.FromSeconds(15);

    private readonly AppDbContext _db;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<PushNotificationService> _logger;

    public PushNotificationService(
        AppDbContext db,
        IHttpClientFactory httpClientFactory,
        ILogger<PushNotificationService> logger)
    {
        _db = db;
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    /// <summary>Upserts the device's push token for the signed-in resident.</summary>
    public async Task RegisterAsync(int accountId, string expoPushToken, CancellationToken cancellationToken = default)
    {
        var purok = await ResolvePurokAsync(accountId, cancellationToken);
        var existing = await _db.PushTokens
            .FirstOrDefaultAsync(item => item.ExpoPushToken == expoPushToken, cancellationToken);

        if (existing is null)
        {
            _db.PushTokens.Add(new PushToken
            {
                AccountId = accountId,
                ExpoPushToken = expoPushToken,
                Purok = purok,
                CreatedAt = DateTime.UtcNow,
                LastSeenAt = DateTime.UtcNow,
            });
        }
        else
        {
            // Same device re-registered, possibly under another account.
            existing.AccountId = accountId;
            existing.Purok = purok;
            existing.LastSeenAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync(cancellationToken);
    }

    /// <summary>Pushes a published bulletin to devices in its targeted purok (or all puroks).</summary>
    public async Task PublishBroadcastAsync(Broadcast broadcast, CancellationToken cancellationToken = default)
    {
        var tokens = await TokensForPurokAsync(broadcast.PurokName(), cancellationToken);
        await SendAsync(
            tokens,
            string.IsNullOrWhiteSpace(broadcast.Title) ? "New barangay bulletin" : broadcast.Title,
            Truncate(broadcast.Message, 400),
            new Dictionary<string, object?>
            {
                ["type"] = "bulletin",
                ["broadcastId"] = broadcast.BroadcastId,
                ["kind"] = broadcast.Kind,
            },
            cancellationToken);
    }

    /// <summary>Pushes a responder assignment to each affected reporter's devices.</summary>
    public async Task NotifyResponderAssignedAsync(
        IReadOnlyCollection<CasualtyReport> reports, string responderName, CancellationToken cancellationToken = default)
    {
        foreach (var (tokens, report) in await TokensByReportAsync(reports, cancellationToken))
        {
            await SendAsync(
                tokens,
                "Responder assigned",
                $"{responderName} is responding to your report {ReportReference(report)}.",
                new Dictionary<string, object?>
                {
                    ["type"] = "report",
                    ["reportId"] = report.ReportId,
                },
                cancellationToken);
        }
    }

    /// <summary>Pushes a status change (verified/resolved/rejected) to each reporter's devices.</summary>
    public async Task NotifyReportStatusAsync(
        IReadOnlyCollection<CasualtyReport> reports, string status, CancellationToken cancellationToken = default)
    {
        foreach (var (tokens, report) in await TokensByReportAsync(reports, cancellationToken))
        {
            var body = status switch
            {
                "Verified" => $"The barangay verified your report {ReportReference(report)}.",
                "Resolved" => $"Your report {ReportReference(report)} has been marked resolved.",
                "Rejected" => $"Your report {ReportReference(report)} was not accepted. Please coordinate with the barangay for details.",
                _ => $"Your report {ReportReference(report)} is now {status.ToLowerInvariant()}.",
            };
            await SendAsync(
                tokens,
                "Report status update",
                body,
                new Dictionary<string, object?>
                {
                    ["type"] = "report",
                    ["reportId"] = report.ReportId,
                },
                cancellationToken);
        }
    }

    /// <summary>Devices for the reports' accounts, paired with each account's first report.</summary>
    private async Task<List<(List<PushToken> Tokens, CasualtyReport Report)>> TokensByReportAsync(
        IReadOnlyCollection<CasualtyReport> reports, CancellationToken cancellationToken)
    {
        var accountIds = reports.Select(report => report.AccountId).Distinct().ToList();
        if (accountIds.Count == 0) return new();

        var tokens = await _db.PushTokens.AsNoTracking()
            .Where(token => accountIds.Contains(token.AccountId))
            .ToListAsync(cancellationToken);

        return tokens
            .GroupBy(token => token.AccountId)
            .Select(group => (group.ToList(), reports.First(report => report.AccountId == group.Key)))
            .ToList();
    }

    private Task<List<PushToken>> TokensForPurokAsync(string? purok, CancellationToken cancellationToken)
    {
        var query = _db.PushTokens.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(purok))
        {
            var target = purok.Trim().ToLowerInvariant();
            query = query.Where(token => token.Purok != null && token.Purok.ToLower() == target);
        }
        return query.ToListAsync(cancellationToken);
    }

    /// <summary>The resident's household purok, used to target zone bulletins.</summary>
    private async Task<string?> ResolvePurokAsync(int accountId, CancellationToken cancellationToken)
    {
        var zone = await _db.Accounts.AsNoTracking()
            .Where(account => account.AccountId == accountId)
            .Select(account => account.Member == null ? null : account.Member.Household!.Zone)
            .FirstOrDefaultAsync(cancellationToken);
        return string.IsNullOrWhiteSpace(zone) ? null : zone.Trim();
    }

    /// <summary>
    /// POSTs the messages to Expo's push service in batches of 100 and drops
    /// tokens Expo reports as unregistered. Never throws: a failed push must
    /// not fail the admin action that triggered it.
    /// </summary>
    private async Task SendAsync(
        IReadOnlyList<PushToken> tokens,
        string title,
        string body,
        Dictionary<string, object?> data,
        CancellationToken cancellationToken)
    {
        if (tokens.Count == 0) return;

        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(SendTimeout);
        try
        {
            var client = _httpClientFactory.CreateClient("expo-push");
            var deadTokens = new List<string>();

            for (var offset = 0; offset < tokens.Count; offset += 100)
            {
                var batch = tokens.Skip(offset).Take(100).ToList();
                var messages = batch
                    .Select(token => new ExpoPushMessage
                    {
                        To = token.ExpoPushToken,
                        Title = title,
                        Body = body,
                        Data = data,
                    })
                    .ToList();

                var response = await client.PostAsJsonAsync(ExpoPushUrl, messages, timeout.Token);
                if (!response.IsSuccessStatusCode)
                {
                    _logger.LogWarning("Expo push service returned status code {StatusCode}.", (int)response.StatusCode);
                    return;
                }

                var tickets = await response.Content.ReadFromJsonAsync<ExpoPushResponse>(timeout.Token);
                for (var index = 0; index < (tickets?.Data?.Count ?? 0) && index < batch.Count; index++)
                {
                    var ticket = tickets!.Data![index];
                    if (ticket.Status == "ok") continue;
                    var error = ticket.Details?.Error;
                    if (error == "DeviceNotRegistered")
                    {
                        deadTokens.Add(batch[index].ExpoPushToken);
                    }
                    else
                    {
                        _logger.LogWarning("Expo rejected push ticket: {Error}.", error ?? "unknown error");
                    }
                }
            }

            if (deadTokens.Count > 0)
            {
                var dead = await _db.PushTokens
                    .Where(token => deadTokens.Contains(token.ExpoPushToken))
                    .ToListAsync(cancellationToken);
                _db.PushTokens.RemoveRange(dead);
                await _db.SaveChangesAsync(cancellationToken);
                _logger.LogInformation("Removed {Count} unregistered push token(s).", dead.Count);
            }
        }
        catch (Exception exception) when (exception is HttpRequestException or TaskCanceledException or System.Text.Json.JsonException)
        {
            _logger.LogWarning(exception, "Push delivery failed; residents still see the update in-app.");
        }
    }

    private static string ReportReference(CasualtyReport report) =>
        $"RPT-{report.ReportId:D5}";

    private static string Truncate(string value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) return "Open the app to read the full bulletin.";
        var trimmed = value.Trim();
        return trimmed.Length <= maxLength ? trimmed : trimmed[..(maxLength - 1)] + "…";
    }

    private sealed class ExpoPushMessage
    {
        [JsonPropertyName("to")] public string To { get; set; } = string.Empty;
        [JsonPropertyName("title")] public string Title { get; set; } = string.Empty;
        [JsonPropertyName("body")] public string Body { get; set; } = string.Empty;
        [JsonPropertyName("sound")] public string Sound { get; set; } = "default";
        [JsonPropertyName("priority")] public string Priority { get; set; } = "high";
        [JsonPropertyName("channelId")] public string ChannelId { get; set; } = PushNotificationService.ChannelId;
        [JsonPropertyName("data")] public Dictionary<string, object?> Data { get; set; } = new();
    }

    private sealed class ExpoPushResponse
    {
        [JsonPropertyName("data")] public List<ExpoPushTicket>? Data { get; set; }
    }

    private sealed class ExpoPushTicket
    {
        [JsonPropertyName("status")] public string? Status { get; set; }
        [JsonPropertyName("details")] public ExpoPushDetails? Details { get; set; }
    }

    private sealed class ExpoPushDetails
    {
        [JsonPropertyName("error")] public string? Error { get; set; }
    }
}
