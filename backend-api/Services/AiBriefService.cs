using System;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Threading;
using System.Threading.Tasks;
using BackendApi.Models;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace BackendApi.Services;

/// <summary>Raised when the ai-service cannot produce a situation brief.</summary>
public sealed class AiBriefException : Exception
{
    public bool ServiceUnavailable { get; }

    public AiBriefException(string message, bool serviceUnavailable, Exception? innerException = null)
        : base(message, innerException)
    {
        ServiceUnavailable = serviceUnavailable;
    }
}

/// <summary>
/// Posts contexts gathered by the API to the FastAPI ai-service
/// (POST /brief for situation briefs, POST /broadcast for compose-alert
/// drafts), which answer with model-written text or a data draft.
/// On Render's free tier the ai-service sleeps after 15 minutes idle and
/// needs about a minute to wake up, so unreachable connections and 502/503/504
/// answers are retried briefly before giving up.
/// </summary>
public sealed class AiBriefService
{
    public const string DefaultBaseUrl = "http://localhost:8000";

    /// <summary>First try plus retries while a slept Render instance boots.</summary>
    private const int MaxAttempts = 4;

    /// <summary>Pause between attempts; a Render cold start takes about 60 seconds.</summary>
    private static readonly TimeSpan RetryDelay = TimeSpan.FromSeconds(30);

    private const string UnavailableMessage =
        "The AI service is unavailable right now — it may be waking up from sleep. Please try again in about a minute.";
    private const string BriefFailureMessage = "The AI brief could not be generated. Please try again later.";
    private const string DraftFailureMessage = "The broadcast message could not be generated. Please try again later.";

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<AiBriefService> _logger;

    public AiBriefService(
        IHttpClientFactory httpClientFactory,
        IConfiguration configuration,
        ILogger<AiBriefService> logger)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _logger = logger;
    }

    public string BaseUrl
    {
        get
        {
            var configured = _configuration["AiService:BaseUrl"];
            return string.IsNullOrWhiteSpace(configured) ? DefaultBaseUrl : configured.Trim().TrimEnd('/');
        }
    }

    public async Task<SituationReportDto> GenerateAsync(SituationContext context, CancellationToken cancellationToken = default)
    {
        HttpResponseMessage response;
        try
        {
            response = await PostWithRetryAsync("/brief", context, cancellationToken);
        }
        catch (HttpRequestException exception)
        {
            _logger.LogError(exception, "The AI service request failed.");
            throw new AiBriefException(
                UnavailableMessage,
                serviceUnavailable: true, exception);
        }
        catch (TaskCanceledException exception) when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogError(exception, "The AI service request timed out.");
            throw new AiBriefException(
                UnavailableMessage,
                serviceUnavailable: true, exception);
        }

        using (response)
        {
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning("The AI service returned status code {StatusCode}.", (int)response.StatusCode);
                var unavailable = IsUnavailableStatus(response.StatusCode);
                throw new AiBriefException(
                    unavailable ? UnavailableMessage : BriefFailureMessage,
                    serviceUnavailable: unavailable);
            }

            SituationReportDto? brief;
            try
            {
                brief = await response.Content.ReadFromJsonAsync<SituationReportDto>(cancellationToken: cancellationToken);
            }
            catch (System.Text.Json.JsonException exception)
            {
                _logger.LogError(exception, "The AI service returned an unreadable response.");
                throw new AiBriefException(BriefFailureMessage, serviceUnavailable: false, exception);
            }

            if (brief is null || string.IsNullOrWhiteSpace(brief.Brief))
            {
                _logger.LogWarning("The AI service returned an empty brief.");
                throw new AiBriefException(BriefFailureMessage, serviceUnavailable: false);
            }

            return brief;
        }
    }

    public async Task<BroadcastDraftDto> GenerateBroadcastDraftAsync(BroadcastContext context, CancellationToken cancellationToken = default)
    {
        HttpResponseMessage response;
        try
        {
            response = await PostWithRetryAsync("/broadcast", context, cancellationToken);
        }
        catch (HttpRequestException exception)
        {
            _logger.LogError(exception, "The AI service request failed.");
            throw new AiBriefException(DraftFailureMessage, serviceUnavailable: true, exception);
        }
        catch (TaskCanceledException exception) when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogError(exception, "The AI service request timed out.");
            throw new AiBriefException(DraftFailureMessage, serviceUnavailable: true, exception);
        }

        using (response)
        {
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning("The AI service returned status code {StatusCode}.", (int)response.StatusCode);
                var unavailable = IsUnavailableStatus(response.StatusCode);
                throw new AiBriefException(
                    unavailable ? UnavailableMessage : DraftFailureMessage,
                    serviceUnavailable: unavailable);
            }

            BroadcastDraftDto? draft;
            try
            {
                draft = await response.Content.ReadFromJsonAsync<BroadcastDraftDto>(cancellationToken: cancellationToken);
            }
            catch (System.Text.Json.JsonException exception)
            {
                _logger.LogError(exception, "The AI service returned an unreadable response.");
                throw new AiBriefException(DraftFailureMessage, serviceUnavailable: false, exception);
            }

            if (draft is null || string.IsNullOrWhiteSpace(draft.Title) || string.IsNullOrWhiteSpace(draft.Message))
            {
                _logger.LogWarning("The AI service returned an empty broadcast draft.");
                throw new AiBriefException(DraftFailureMessage, serviceUnavailable: false);
            }

            return draft;
        }
    }

    /// <summary>
    /// POSTs once, retrying while the ai-service is unreachable or answers a
    /// gateway error — the signature of a Render free instance still booting
    /// from sleep. The final attempt's result (or exception) is returned as-is
    /// for the caller to interpret.
    /// </summary>
    private async Task<HttpResponseMessage> PostWithRetryAsync<TBody>(string path, TBody body, CancellationToken cancellationToken)
        where TBody : class
    {
        var client = _httpClientFactory.CreateClient("ai-brief");

        for (var attempt = 1; ; attempt++)
        {
            HttpResponseMessage response;
            try
            {
                response = await client.PostAsJsonAsync($"{BaseUrl}{path}", body, cancellationToken);
            }
            catch (HttpRequestException exception) when (attempt < MaxAttempts)
            {
                _logger.LogWarning(exception, "AI service unreachable (attempt {Attempt}/{MaxAttempts}); retrying.", attempt, MaxAttempts);
                await Task.Delay(RetryDelay, cancellationToken);
                continue;
            }
            catch (TaskCanceledException exception) when (attempt < MaxAttempts && !cancellationToken.IsCancellationRequested)
            {
                _logger.LogWarning(exception, "AI service request timed out (attempt {Attempt}/{MaxAttempts}); retrying.", attempt, MaxAttempts);
                await Task.Delay(RetryDelay, cancellationToken);
                continue;
            }

            if (response.IsSuccessStatusCode || attempt >= MaxAttempts || !IsUnavailableStatus(response.StatusCode))
            {
                return response;
            }

            _logger.LogWarning(
                "AI service returned status code {StatusCode} (attempt {Attempt}/{MaxAttempts}); waiting for it to wake up.",
                (int)response.StatusCode, attempt, MaxAttempts);
            response.Dispose();
            await Task.Delay(RetryDelay, cancellationToken);
        }
    }

    private static bool IsUnavailableStatus(HttpStatusCode statusCode) =>
        statusCode is HttpStatusCode.BadGateway
            or HttpStatusCode.ServiceUnavailable
            or HttpStatusCode.GatewayTimeout;
}
