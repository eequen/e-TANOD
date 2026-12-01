using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using BackendApi.Data;
using BackendApi.Filters;
using BackendApi.Models;
using BackendApi.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace BackendApi.Controllers;

[ApiController]
[Route("api/admin")]
[AdminAuthorize]
public class AdminController : ControllerBase
{
    private static readonly string[] Statuses = { "Submitted", "Verified", "Resolved", "Rejected" };
    private static readonly string[] Severities = { "Minor", "Moderate", "Severe" };
    private static readonly string[] BroadcastKinds = { "Evacuate", "Advisory", "All clear" };
    private static readonly string[] BroadcastStatuses = { "Queued", "Sent", "Revoked" };
    private static readonly string[] Disasters = { "Fire", "Typhoon", "Landslide", "Flood" };
    private static readonly TimeSpan PhilippineOffset = TimeSpan.FromHours(8);
    /// <summary>CamelCase so the SSE payload matches the dashboard's ReportArrival type.</summary>
    private static readonly JsonSerializerOptions StreamJsonOptions = new(JsonSerializerDefaults.Web);

    private readonly AppDbContext _db;
    private readonly IConfiguration _configuration;
    private readonly PushNotificationService _push;
    private readonly ReportNotifier _notifier;

    public AdminController(AppDbContext db, IConfiguration configuration, PushNotificationService push, ReportNotifier notifier)
    {
        _db = db;
        _configuration = configuration;
        _push = push;
        _notifier = notifier;
    }

    [HttpGet("reports")]
    public async Task<ActionResult<List<AdminReportDto>>> GetReports()
    {
        var reports = await ReportsWithReporter().OrderByDescending(report => report.CreatedAt).ToListAsync();
        var (_, clusterOf) = BuildClusters(reports);
        return Ok(reports.Select(report => ToReportDto(report, clusterOf[report.ReportId])).ToList());
    }

    /// <summary>
    /// Server-sent events: pushes each newly submitted report to every open
    /// dashboard in real time. The dashboard reads it with fetch (EventSource
    /// cannot send the admin bearer token). A comment frame every 25 seconds
    /// keeps proxies from dropping an idle stream.
    /// </summary>
    [HttpGet("reports/stream")]
    public async Task StreamReports(CancellationToken cancellationToken)
    {
        Response.Headers.ContentType = "text/event-stream";
        Response.Headers.CacheControl = "no-cache";
        Response.Headers["X-Accel-Buffering"] = "no";

        var channel = _notifier.Subscribe();
        try
        {
            // "retry" tells browsers how long to wait if the stream drops.
            await Response.WriteAsync("retry: 3000\n\n", cancellationToken);
            await Response.Body.FlushAsync(cancellationToken);

            // One pending wait is kept across iterations: calling WaitToReadAsync
            // again while a heartbeat is outstanding would race the first wait.
            Task<bool>? pendingWait = null;
            while (!cancellationToken.IsCancellationRequested)
            {
                pendingWait ??= channel.Reader.WaitToReadAsync(cancellationToken).AsTask();
                var heartbeat = Task.Delay(TimeSpan.FromSeconds(25), cancellationToken);
                if (await Task.WhenAny(pendingWait, heartbeat) == heartbeat)
                {
                    await Response.WriteAsync(": heartbeat\n\n", cancellationToken);
                    await Response.Body.FlushAsync(cancellationToken);
                    continue; // reuse the still-pending wait
                }

                if (!await pendingWait) break; // writer completed — nothing more will arrive
                pendingWait = null;

                while (channel.Reader.TryRead(out var arrival))
                {
                    var json = JsonSerializer.Serialize(arrival, StreamJsonOptions);
                    await Response.WriteAsync($"event: report\ndata: {json}\n\n", cancellationToken);
                    await Response.Body.FlushAsync(cancellationToken);
                }
            }
        }
        catch (OperationCanceledException)
        {
            // Admin closed the tab; expected.
        }
        catch (IOException)
        {
            // Connection dropped mid-write; expected.
        }
        finally
        {
            _notifier.Unsubscribe(channel);
        }
    }

    [HttpPatch("reports/{id:int}/status")]
    public async Task<ActionResult> UpdateReportStatus(int id, [FromBody] UpdateStatusRequest request)
    {
        var status = NormalizeStatus(request?.Status);
        if (status is null) return BadRequest("Status must be one of: Submitted, Verified, Resolved, Rejected.");

        var report = await _db.CasualtyReports.FirstOrDefaultAsync(item => item.ReportId == id);
        if (report is null) return NotFound();

        var previous = report.Status;
        report.Status = status;
        ApplyResolvedStamp(report, "admin");
        await _db.SaveChangesAsync();
        if (previous != status)
            await _push.NotifyReportStatusAsync(new[] { report }, status);
        return NoContent();
    }

    /// <summary>Manual severity flag set by an official; null clears the flag.</summary>
    [HttpPatch("reports/{id:int}/severity")]
    public async Task<ActionResult> UpdateReportSeverity(int id, [FromBody] UpdateSeverityRequest request)
    {
        if (request?.Severity is not null && !string.IsNullOrWhiteSpace(request.Severity) &&
            NormalizeSeverity(request.Severity) is null)
        {
            return BadRequest("Severity must be Minor, Moderate, or Severe.");
        }

        var report = await _db.CasualtyReports.FirstOrDefaultAsync(item => item.ReportId == id);
        if (report is null) return NotFound();

        report.Severity = NormalizeSeverity(request?.Severity);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>Assign (or clear, with a null responder) a responder to a cluster's open reports.</summary>
    [HttpPatch("clusters/{clusterId}/responder")]
    public async Task<ActionResult> AssignClusterResponder(string clusterId, [FromBody] AssignResponderRequest request)
    {
        var reports = await _db.CasualtyReports.ToListAsync();
        var group = ClusterService.FindByClusterId(ClusterService.Group(reports.Select(ToPoint).ToList()), clusterId);
        if (group is null) return NotFound();

        string? responderName = null;
        if (request?.ResponderId is > 0)
        {
            var responder = await _db.Responders.AsNoTracking()
                .FirstOrDefaultAsync(item => item.ResponderId == request.ResponderId.Value);
            if (responder is null) return NotFound("Responder not found.");
            responderName = responder.Name;
        }

        var assignedAt = responderName is null ? (DateTime?)null : DateTime.UtcNow;
        var affected = reports
            .Where(report => group.Contains(report.ReportId) && report.Status is "Submitted" or "Verified")
            .ToList();
        foreach (var report in affected)
        {
            report.ResponderName = responderName;
            report.AssignedAt = assignedAt;
        }

        await _db.SaveChangesAsync();
        if (responderName is not null && affected.Count > 0)
            await _push.NotifyResponderAssignedAsync(affected, responderName);
        return NoContent();
    }

    [HttpGet("responders")]
    public async Task<ActionResult<List<ResponderDto>>> GetResponders()
    {
        var responders = await _db.Responders.AsNoTracking().OrderBy(item => item.Name).ToListAsync();
        return Ok(responders.Select(ToResponderDto).ToList());
    }

    [HttpPost("responders")]
    public async Task<ActionResult<ResponderDto>> CreateResponder([FromBody] CreateResponderRequest request)
    {
        var name = request?.Name?.Trim();
        if (string.IsNullOrWhiteSpace(name)) return BadRequest("Responder name is required.");
        if (name.Length > 100) return BadRequest("Responder name must be 100 characters or fewer.");
        var contact = request?.Contact?.Trim();
        if (contact is { Length: > 40 }) return BadRequest("Contact must be 40 characters or fewer.");

        var responder = new Responder { Name = name, Contact = string.IsNullOrWhiteSpace(contact) ? null : contact };
        _db.Responders.Add(responder);
        await _db.SaveChangesAsync();
        return CreatedAtAction(nameof(GetResponders), new { }, ToResponderDto(responder));
    }

    [HttpDelete("responders/{id:int}")]
    public async Task<ActionResult> DeleteResponder(int id)
    {
        var responder = await _db.Responders.FirstOrDefaultAsync(item => item.ResponderId == id);
        if (responder is null) return NotFound();

        // Reports keep the responder name as a snapshot, so deleting is always safe.
        _db.Responders.Remove(responder);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("clusters")]
    public async Task<ActionResult<List<ClusterDto>>> GetClusters([FromQuery] bool activeOnly = false)
    {
        var reports = await ReportsWithReporter().ToListAsync();
        var (clusters, _) = BuildClusters(reports);
        return Ok(clusters
            .Where(cluster => !activeOnly || cluster.Status is "Submitted" or "Verified")
            .OrderByDescending(cluster => PriorityRank(cluster.Priority))
            .ThenByDescending(cluster => cluster.LatestReportedAt)
            .ToList());
    }

    [HttpGet("clusters/{clusterId}")]
    public async Task<ActionResult<ClusterDetailDto>> GetCluster(string clusterId)
    {
        var reports = await ReportsWithReporter().ToListAsync();
        var group = ClusterService.FindByClusterId(ClusterService.Group(reports.Select(ToPoint).ToList()), clusterId);
        if (group is null) return NotFound();
        var (clusters, _) = BuildClusters(reports);
        var cluster = clusters.FirstOrDefault(item => item.ClusterId.Equals(ClusterService.ClusterId(group[0]), StringComparison.OrdinalIgnoreCase));
        if (cluster is null) return NotFound();

        var top = cluster.Reports.OrderByDescending(report => PriorityRank(report.Priority)).ThenBy(report => report.CreatedAt).First();
        var statuses = await _db.CasualtyReports.AsNoTracking()
            .Where(report => report.AccountId == top.AccountId)
            .Select(report => report.Status)
            .ToListAsync();
        var stats = new ReporterStatsDto(top.AccountId, top.ReporterName, statuses.Count,
            statuses.Count(status => status is "Verified" or "Resolved"), statuses.Count(status => status == "Rejected"), top.Ticket);

        return Ok(new ClusterDetailDto(cluster, stats));
    }

    [HttpPatch("clusters/{clusterId}/status")]
    public async Task<ActionResult> UpdateClusterStatus(string clusterId, [FromBody] UpdateStatusRequest request)
    {
        var status = NormalizeStatus(request?.Status);
        if (status is null or "Submitted") return BadRequest("Cluster status must be one of: Verified, Resolved, Rejected.");

        var reports = await _db.CasualtyReports.ToListAsync();
        var group = ClusterService.FindByClusterId(ClusterService.Group(reports.Select(ToPoint).ToList()), clusterId);
        if (group is null) return NotFound();

        var changeableStatuses = status == "Verified" ? new[] { "Submitted" } : new[] { "Submitted", "Verified" };
        var changed = reports
            .Where(report => group.Contains(report.ReportId) && changeableStatuses.Contains(report.Status))
            .ToList();
        foreach (var report in changed)
        {
            report.Status = status;
            ApplyResolvedStamp(report, "admin");
        }

        await _db.SaveChangesAsync();
        if (changed.Count > 0)
            await _push.NotifyReportStatusAsync(changed, status);
        return NoContent();
    }

    [HttpGet("summary")]
    public async Task<ActionResult<AdminSummaryDto>> GetSummary()
    {
        var reports = await ReportsWithReporter().ToListAsync();
        var (clusters, _) = BuildClusters(reports);
        var latestAdvisory = await _db.Broadcasts.AsNoTracking()
            .Where(broadcast => broadcast.Kind == "Advisory")
            .OrderByDescending(broadcast => broadcast.CreatedAt)
            .Select(broadcast => broadcast.Title)
            .FirstOrDefaultAsync();

        return Ok(new AdminSummaryDto(
            reports.Count,
            reports.Count(report => report.Status == "Submitted"),
            reports.Count(report => report.Status == "Verified"),
            reports.Count(report => report.Status == "Resolved"),
            reports.Count(report => report.Status == "Rejected"),
            clusters.Count(cluster => cluster.Status is "Submitted" or "Verified"),
            latestAdvisory));
    }

    [HttpGet("official-report")]
    public async Task<ActionResult<OfficialReportDto>> GetOfficialReport(
        [FromQuery] string? disaster, [FromQuery] string? from, [FromQuery] string? to)
    {
        if (!TryParseDate(from, out var fromDate) || !TryParseDate(to, out var toDate) || toDate < fromDate)
            return BadRequest("Provide a valid date range as yyyy-MM-dd.");

        string? disasterType = null;
        if (!string.IsNullOrWhiteSpace(disaster) && !disaster.Equals("All", StringComparison.OrdinalIgnoreCase))
        {
            disasterType = Disasters.FirstOrDefault(item => item.Equals(disaster, StringComparison.OrdinalIgnoreCase));
            if (disasterType is null) return BadRequest("Disaster must be Fire, Typhoon, Landslide, Flood, or All.");
        }

        var fromUtc = DateTime.SpecifyKind(fromDate.Add(-PhilippineOffset), DateTimeKind.Utc);
        var toUtc = DateTime.SpecifyKind(toDate.AddDays(1).Add(-PhilippineOffset), DateTimeKind.Utc);
        IQueryable<CasualtyReport> query = ReportsWithReporter().Where(report => report.CreatedAt >= fromUtc && report.CreatedAt < toUtc);
        if (disasterType is not null) query = query.Where(report => report.DisasterType == disasterType);

        var reports = await query.ToListAsync();
        var (clusters, _) = BuildClusters(reports);
        var countedReports = reports.Where(report => report.Status != "Rejected").ToList();
        var householdIds = countedReports.Select(report => report.HouseholdId).Distinct().ToList();
        var memberCounts = await MemberCountsByHousehold();
        var affectedPersons = householdIds.Sum(id => memberCounts.TryGetValue(id, out var count) ? count : 0);

        var adminId = (int)HttpContext.Items[AdminAuthorizeAttribute.AccountIdItem]!;
        var admin = await _db.Accounts.AsNoTracking().FirstOrDefaultAsync(account => account.AccountId == adminId);

        return Ok(new OfficialReportDto(
            disasterType ?? "All", fromDate.ToString("yyyy-MM-dd"), toDate.ToString("yyyy-MM-dd"), DateTime.UtcNow,
            reports.Count, reports.Count(report => report.Status is "Verified" or "Resolved"),
            householdIds.Count, affectedPersons,
            clusters.Where(cluster => cluster.Status is "Verified" or "Resolved")
                .Select(cluster => new VerifiedClusterDto(cluster.ClusterId, cluster.DisasterType, cluster.Zone, cluster.ReportCount, cluster.Status)).ToList(),
            admin?.DisplayName ?? admin?.Username ?? "Barangay official"));
    }

    [HttpPost("situation-report")]
    public async Task<ActionResult<SituationReportDto>> GenerateSituationReport(
        [FromBody] SituationReportRequest? request,
        [FromServices] AiBriefService aiBriefService,
        CancellationToken cancellationToken)
    {
        if (!TryParseDate(request?.From, out var fromDate)) fromDate = DateTime.Today.AddDays(-2);
        if (!TryParseDate(request?.To, out var toDate)) toDate = DateTime.Today;
        if (toDate < fromDate) return BadRequest("Provide a valid date range as yyyy-MM-dd.");

        string? disasterType = null;
        var disaster = request?.Disaster?.Trim();
        if (!string.IsNullOrWhiteSpace(disaster) && !disaster.Equals("All", StringComparison.OrdinalIgnoreCase))
        {
            disasterType = Disasters.FirstOrDefault(item => item.Equals(disaster, StringComparison.OrdinalIgnoreCase));
            if (disasterType is null) return BadRequest("Disaster must be Fire, Typhoon, Landslide, Flood, or All.");
        }

        var fromUtc = DateTime.SpecifyKind(fromDate.Add(-PhilippineOffset), DateTimeKind.Utc);
        var toUtc = DateTime.SpecifyKind(toDate.AddDays(1).Add(-PhilippineOffset), DateTimeKind.Utc);
        IQueryable<CasualtyReport> query = ReportsWithReporter().Where(report => report.CreatedAt >= fromUtc && report.CreatedAt < toUtc);
        if (disasterType is not null) query = query.Where(report => report.DisasterType == disasterType);

        var reports = await query.ToListAsync(cancellationToken);
        var counted = reports.Where(report => report.Status != "Rejected").ToList();
        var (clusters, _) = BuildClusters(counted);

        var memberCounts = await MemberCountsByHousehold();
        int PersonsOf(CasualtyReport report) => memberCounts.TryGetValue(report.HouseholdId, out var count) ? count : 0;

        var householdIds = counted.Select(report => report.HouseholdId).Distinct().ToList();
        var affectedPersons = householdIds.Sum(id => memberCounts.TryGetValue(id, out var count) ? count : 0);
        var affectedMembers = householdIds.Count == 0
            ? new List<Member>()
            : await _db.Members.AsNoTracking()
                .Where(member => householdIds.Contains(member.HouseholdId))
                .ToListAsync(cancellationToken);

        var census = new SituationCensus(
            await _db.Households.CountAsync(cancellationToken),
            await _db.Members.CountAsync(cancellationToken),
            await _db.Members.CountAsync(member => member.IsSeniorCitizen, cancellationToken),
            await _db.Members.CountAsync(member => member.IsPwd, cancellationToken));

        var context = new SituationContext(
            _configuration["Barangay:Name"] ?? "Tabangao Ambulong",
            _configuration["Barangay:City"] ?? "Batangas City",
            _configuration["Barangay:Province"] ?? "Batangas",
            DateTime.UtcNow,
            new SituationPeriod(
                disasterType ?? "All",
                fromDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                toDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)),
            new SituationTotals(
                reports.Count, counted.Count,
                counted.Count(report => report.Status == "Submitted"),
                counted.Count(report => report.Status == "Verified"),
                counted.Count(report => report.Status == "Resolved"),
                reports.Count - counted.Count,
                householdIds.Count, affectedPersons,
                clusters.Count(cluster => cluster.Status is "Submitted" or "Verified")),
            GroupByKey(counted, report => report.DisasterType ?? "Unspecified", PersonsOf),
            GroupByKey(counted, report => string.IsNullOrWhiteSpace(report.Household?.Zone) ? "Unzoned" : report.Household!.Zone!, PersonsOf),
            counted.GroupBy(report => report.PriorityTag ?? "Green")
                .Select(group => new SituationCount(group.Key, group.Count(), group.Sum(PersonsOf),
                    group.Count(report => report.Status == "Submitted")))
                .OrderByDescending(item => PriorityRank(item.Key))
                .ToList(),
            clusters.OrderByDescending(cluster => PriorityRank(cluster.Priority))
                .ThenByDescending(cluster => cluster.ReportCount)
                .Take(6)
                .Select(cluster => new SituationCluster(cluster.ClusterId, cluster.DisasterType, cluster.Zone,
                    cluster.ReportCount, cluster.Priority, cluster.Status))
                .ToList(),
            counted.OrderByDescending(report => report.CreatedAt)
                .Take(8)
                .Select(report => new SituationReportItem($"T-{report.ReportId}", report.Household?.Zone,
                    report.DisasterType, report.PriorityTag ?? "Green", report.Status, report.CreatedAt))
                .ToList(),
            census,
            new SituationVulnerable(
                affectedMembers.Count(member => member.IsSeniorCitizen),
                affectedMembers.Count(member => member.IsPwd)));

        try
        {
            return Ok(await aiBriefService.GenerateAsync(context, cancellationToken));
        }
        catch (AiBriefException exception)
        {
            return StatusCode(
                exception.ServiceUnavailable
                    ? StatusCodes.Status503ServiceUnavailable
                    : StatusCodes.Status502BadGateway,
                exception.Message);
        }
    }

    [HttpGet("census")]
    public async Task<ActionResult<CensusDto>> GetCensus()
    {
        var households = await _db.Households.AsNoTracking().Include(household => household.Members)
            .OrderBy(household => household.HouseholdId).ToListAsync();
        var items = households.Select(household =>
        {
            var members = household.Members ?? new List<Member>();
            var head = members.FirstOrDefault(member => member.MemberId == household.HeadOfFamilyId)
                       ?? members.FirstOrDefault(member => member.RelationshipToHead == "Head");
            return new CensusHouseholdDto(household.HouseholdId, household.Address, household.Zone,
                head is null ? null : $"{head.FirstName} {head.LastName}", members.Count,
                members.Count(member => member.IsSeniorCitizen), members.Count(member => member.IsPwd),
                household.Latitude, household.Longitude);
        }).ToList();

        return Ok(new CensusDto(items.Count, items.Sum(item => item.Residents), items.Sum(item => item.Seniors), items.Sum(item => item.Pwd), items));
    }

    [HttpPost("broadcasts/preview")]
    public async Task<ActionResult<ZonePreviewDto>> PreviewZone([FromBody] ZoneRequest zone)
    {
        var error = ValidateZone(zone);
        if (error is not null) return BadRequest(error);
        return Ok(await MeasureZone(zone));
    }

    [HttpGet("broadcasts")]
    public async Task<ActionResult<List<BroadcastDto>>> GetBroadcasts(
        [FromQuery] int limit = 50, [FromQuery] string? status = null, [FromQuery] string? kind = null, [FromQuery] string? q = null)
    {
        var query = _db.Broadcasts.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
        {
            var statusValue = NormalizeBroadcastStatus(status);
            if (statusValue is null) return BadRequest("Status must be Queued, Sent, or Revoked.");
            query = query.Where(broadcast => broadcast.Status == statusValue);
        }

        if (!string.IsNullOrWhiteSpace(kind))
        {
            var kindValue = BroadcastKinds.FirstOrDefault(item => item.Equals(kind.Trim(), StringComparison.OrdinalIgnoreCase));
            if (kindValue is null) return BadRequest("Kind must be Evacuate, Advisory, or All clear.");
            query = query.Where(broadcast => broadcast.Kind == kindValue);
        }

        if (!string.IsNullOrWhiteSpace(q))
        {
            var needle = q.Trim().ToLower();
            query = query.Where(broadcast => broadcast.Title.ToLower().Contains(needle) || broadcast.Message.ToLower().Contains(needle));
        }

        var rows = await query.OrderByDescending(broadcast => broadcast.CreatedAt)
            .Take(Math.Clamp(limit, 1, 200)).ToListAsync();
        return Ok(rows.Select(ToBroadcastDto).ToList());
    }

    [HttpPost("broadcasts")]
    public async Task<ActionResult<BroadcastDto>> CreateBroadcast([FromBody] CreateBroadcastRequest request)
    {
        var kind = BroadcastKinds.FirstOrDefault(item => item.Equals(request?.Kind?.Trim(), StringComparison.OrdinalIgnoreCase));
        if (kind is null) return BadRequest("Kind must be Evacuate, Advisory, or All clear.");

        var title = request!.Title?.Trim();
        var message = request.Message?.Trim();
        if (string.IsNullOrEmpty(title) || title.Length > 150) return BadRequest("Title is required (max 150 characters).");
        if (string.IsNullOrEmpty(message) || message.Length > 1000) return BadRequest("Message is required (max 1000 characters).");

        var scheduledAt = request.ScheduledAt;
        if (scheduledAt.HasValue && scheduledAt.Value.Kind == DateTimeKind.Unspecified)
            scheduledAt = DateTime.SpecifyKind(scheduledAt.Value, DateTimeKind.Utc);
        var sendNow = request.SendNow == true;
        if (sendNow && scheduledAt.HasValue) return BadRequest("Choose send now or a schedule, not both.");
        if (scheduledAt.HasValue && scheduledAt.Value <= DateTime.UtcNow) return BadRequest("Schedule time must be in the future.");

        var error = ValidateZone(request.Zone);
        if (error is not null) return BadRequest(error);

        var zone = request.Zone!;
        var measured = await MeasureZone(zone);
        if (measured.Residents == 0) return BadRequest("The selected zone contains no registered residents.");

        var broadcast = new Broadcast
        {
            Kind = kind,
            Title = title,
            Message = message,
            ZoneType = zone.Type!.ToLowerInvariant(),
            ZoneJson = JsonSerializer.Serialize(zone),
            Households = measured.Households,
            Residents = measured.Residents,
            AreaKm2 = measured.AreaKm2,
            Status = sendNow ? "Sent" : "Queued",
            ScheduledAt = sendNow ? null : scheduledAt,
            SentAt = sendNow ? DateTime.UtcNow : null,
            CreatedByAccountId = (int)HttpContext.Items[AdminAuthorizeAttribute.AccountIdItem]!,
            CreatedAt = DateTime.UtcNow,
        };
        _db.Broadcasts.Add(broadcast);
        await _db.SaveChangesAsync();
        if (sendNow)
            await _push.PublishBroadcastAsync(broadcast);
        return StatusCode(StatusCodes.Status201Created, ToBroadcastDto(broadcast));
    }

    /// <summary>Drafts a title and message for the compose screen from the selected zone.</summary>
    [HttpPost("broadcasts/draft")]
    public async Task<ActionResult<BroadcastDraftDto>> DraftBroadcastMessage(
        [FromBody] BroadcastDraftRequest? request,
        [FromServices] AiBriefService aiBriefService,
        CancellationToken cancellationToken)
    {
        var kind = BroadcastKinds.FirstOrDefault(item => item.Equals(request?.Kind?.Trim(), StringComparison.OrdinalIgnoreCase));
        if (kind is null) return BadRequest("Kind must be Evacuate, Advisory, or All clear.");

        var error = ValidateZone(request!.Zone);
        if (error is not null) return BadRequest(error);
        var zone = request.Zone!;

        var households = await _db.Households.AsNoTracking().ToListAsync(cancellationToken);
        var (inside, area) = ResolveZone(zone, households);
        var memberCounts = await MemberCountsByHousehold();
        var residents = inside.Sum(household => memberCounts.TryGetValue(household.HouseholdId, out var count) ? count : 0);

        var puroks = inside
            .GroupBy(household => (household.Zone ?? "").Trim())
            .Where(group => group.Key.Length > 0)
            .OrderByDescending(group => group.Count())
            .ThenBy(group => group.Key)
            .Take(3)
            .Select(group => group.Key)
            .ToList();
        if (puroks.Count == 0 && zone.Type!.Equals("purok", StringComparison.OrdinalIgnoreCase) && !string.IsNullOrWhiteSpace(zone.Name))
            puroks.Add(zone.Name.Trim());

        var context = new BroadcastContext(
            kind,
            _configuration["Barangay:Name"] ?? "Tabangao Ambulong",
            _configuration["Barangay:City"] ?? "Batangas City",
            _configuration["Barangay:Province"] ?? "Batangas",
            DateTime.UtcNow,
            new BroadcastLocation(
                zone.Type!.ToLowerInvariant(), puroks,
                zone.CenterLat, zone.CenterLng, zone.RadiusM,
                Math.Round(area, 3), inside.Count, residents),
            await OpenIncidentsInZone(zone, cancellationToken));

        try
        {
            return Ok(await aiBriefService.GenerateBroadcastDraftAsync(context, cancellationToken));
        }
        catch (AiBriefException exception)
        {
            return StatusCode(
                exception.ServiceUnavailable
                    ? StatusCodes.Status503ServiceUnavailable
                    : StatusCodes.Status502BadGateway,
                exception.Message);
        }
    }

    /// <summary>Release a queued or revoked broadcast into the resident feed immediately.</summary>
    [HttpPost("broadcasts/{id:int}/publish")]
    public async Task<ActionResult<BroadcastDto>> PublishBroadcast(int id)
    {
        var broadcast = await _db.Broadcasts.FirstOrDefaultAsync(item => item.BroadcastId == id);
        if (broadcast is null) return NotFound();
        if (broadcast.Status == "Sent") return BadRequest("This broadcast is already in the resident feed.");
        broadcast.Status = "Sent";
        broadcast.SentAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        await _push.PublishBroadcastAsync(broadcast);
        return Ok(ToBroadcastDto(broadcast));
    }

    /// <summary>Pull a sent broadcast back out of the resident feed.</summary>
    [HttpPost("broadcasts/{id:int}/revoke")]
    public async Task<ActionResult<BroadcastDto>> RevokeBroadcast(int id)
    {
        var broadcast = await _db.Broadcasts.FirstOrDefaultAsync(item => item.BroadcastId == id);
        if (broadcast is null) return NotFound();
        if (broadcast.Status != "Sent") return BadRequest("Only sent broadcasts can be revoked. Delete the draft instead.");
        broadcast.Status = "Revoked";
        await _db.SaveChangesAsync();
        return Ok(ToBroadcastDto(broadcast));
    }

    [HttpDelete("broadcasts/{id:int}")]
    public async Task<IActionResult> DeleteBroadcast(int id)
    {
        var broadcast = await _db.Broadcasts.FirstOrDefaultAsync(item => item.BroadcastId == id);
        if (broadcast is null) return NotFound();
        _db.Broadcasts.Remove(broadcast);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    private IQueryable<CasualtyReport> ReportsWithReporter() =>
        _db.CasualtyReports.AsNoTracking()
            .Include(report => report.Household)
            .Include(report => report.Account)
            .ThenInclude(account => account!.Member);

    private async Task<Dictionary<int, int>> MemberCountsByHousehold() =>
        await _db.Members.AsNoTracking()
            .GroupBy(member => member.HouseholdId)
            .Select(group => new { group.Key, Count = group.Count() })
            .ToDictionaryAsync(item => item.Key, item => item.Count);

    private static List<SituationCount> GroupByKey(
        List<CasualtyReport> reports,
        Func<CasualtyReport, string> keySelector,
        Func<CasualtyReport, int> personsOf) =>
        reports.GroupBy(keySelector)
            .Select(group => new SituationCount(
                group.Key, group.Count(), group.Sum(personsOf),
                group.Count(report => report.Status == "Submitted")))
            .OrderByDescending(item => item.Reports)
            .ThenBy(item => item.Key, StringComparer.Ordinal)
            .ToList();

    private static ClusterPoint ToPoint(CasualtyReport report) =>
        new(report.ReportId, report.DisasterType, report.Status, (double)report.Latitude, (double)report.Longitude);

    private static (List<ClusterDto> Clusters, Dictionary<int, string> ClusterOf) BuildClusters(IReadOnlyList<CasualtyReport> reports)
    {
        var byId = reports.ToDictionary(report => report.ReportId);
        var clusterOf = new Dictionary<int, string>();
        var clusters = new List<ClusterDto>();

        foreach (var group in ClusterService.Group(reports.Select(ToPoint).ToList()))
        {
            var id = ClusterService.ClusterId(group[0]);
            var members = group.Select(reportId => byId[reportId]).ToList();
            foreach (var member in members) clusterOf[member.ReportId] = id;

            var latitude = members.Average(member => (double)member.Latitude);
            var longitude = members.Average(member => (double)member.Longitude);
            var spread = members.Max(member => GeoMath.DistanceMeters(latitude, longitude, (double)member.Latitude, (double)member.Longitude));
            var first = members.OrderBy(member => member.CreatedAt).First();
            var statuses = members.Select(member => member.Status).ToList();
            var dtos = members.OrderByDescending(member => member.CreatedAt).Select(member => ToReportDto(member, id)).ToList();

            clusters.Add(new ClusterDto(
                id, first.DisasterType,
                members.OrderByDescending(member => PriorityRank(member.PriorityTag)).First().PriorityTag,
                DeriveClusterStatus(statuses), members.Count, statuses.Count(status => status == "Submitted"),
                latitude, longitude, Math.Max(25, spread + 15),
                first.Household?.Zone, first.Household?.Address,
                first.CreatedAt, members.Max(member => member.CreatedAt), dtos));
        }

        return (clusters, clusterOf);
    }

    private static string DeriveClusterStatus(IReadOnlyCollection<string> statuses)
    {
        if (statuses.All(status => status == "Rejected")) return "Rejected";
        var live = statuses.Where(status => status != "Rejected").ToList();
        if (live.Any(status => status == "Submitted")) return "Submitted";
        return live.Any(status => status == "Verified") ? "Verified" : "Resolved";
    }

    private static AdminReportDto ToReportDto(CasualtyReport report, string clusterId)
    {
        var member = report.Account?.Member;
        var name = member is not null ? $"{member.FirstName} {member.LastName}" : report.Account?.Username ?? "Unknown";
        return new AdminReportDto(report.ReportId, $"T-{report.ReportId}", clusterId, report.DisasterType, report.PriorityTag,
            report.Status, report.Description, report.Latitude, report.Longitude, report.PhotoUrl, report.CreatedAt,
            report.AccountId, name, report.Household?.Zone, report.Household?.Address,
            report.Severity, report.ResponderName, report.AssignedAt, report.ResolvedAt, report.ResolvedBy);
    }

    private static int PriorityRank(string? priority) => priority switch { "Red" => 3, "Orange" => 2, _ => 1 };

    private static string? NormalizeStatus(string? status) =>
        Statuses.FirstOrDefault(value => value.Equals(status?.Trim(), StringComparison.OrdinalIgnoreCase));

    private static string? NormalizeSeverity(string? severity) =>
        Severities.FirstOrDefault(value => value.Equals(severity?.Trim(), StringComparison.OrdinalIgnoreCase));

    /// <summary>Records who resolved the report and when, or clears the stamps when it leaves Resolved.</summary>
    private static void ApplyResolvedStamp(CasualtyReport report, string resolvedBy)
    {
        if (report.Status == "Resolved")
        {
            report.ResolvedAt ??= DateTime.UtcNow;
            report.ResolvedBy ??= resolvedBy;
        }
        else
        {
            report.ResolvedAt = null;
            report.ResolvedBy = null;
        }
    }

    private static ResponderDto ToResponderDto(Responder responder) =>
        new(responder.ResponderId, responder.Name, responder.Contact, responder.CreatedAt);

    private static bool TryParseDate(string? value, out DateTime date) =>
        DateTime.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out date);

    private static BroadcastDto ToBroadcastDto(Broadcast broadcast) =>
        new(broadcast.BroadcastId, broadcast.Kind, broadcast.Title, broadcast.Message, broadcast.ZoneType,
            broadcast.PurokName(), broadcast.Households, broadcast.Residents, broadcast.AreaKm2, broadcast.Status,
            broadcast.CreatedAt, broadcast.ScheduledAt, broadcast.SentAt);

    private static string? NormalizeBroadcastStatus(string? status) =>
        BroadcastStatuses.FirstOrDefault(value => value.Equals(status?.Trim(), StringComparison.OrdinalIgnoreCase));

    private static string? ValidateZone(ZoneRequest? zone)
    {
        static bool ValidLatLng(double latitude, double longitude) => latitude is >= -90 and <= 90 && longitude is >= -180 and <= 180;

        switch (zone?.Type?.ToLowerInvariant())
        {
            case "circle":
                if (zone.CenterLat is null || zone.CenterLng is null || !ValidLatLng(zone.CenterLat.Value, zone.CenterLng.Value))
                    return "Circle zone needs a valid center.";
                if (zone.RadiusM is null or < 20 or > 5000) return "Radius must be between 20 m and 5,000 m.";
                return null;
            case "polygon":
                if (zone.Points is null || zone.Points.Count < 3 || zone.Points.Count > 100)
                    return "Polygon zone needs 3 to 100 points.";
                return zone.Points.All(point => ValidLatLng(point.Lat, point.Lng)) ? null : "Polygon contains an invalid coordinate.";
            case "purok":
                if (string.IsNullOrWhiteSpace(zone.Name) || zone.Name.Trim().Length > 60)
                    return "Purok target needs a name (max 60 characters).";
                return null;
            default:
                return "Zone type must be circle, polygon, or purok.";
        }
    }

    private static (List<Household> Inside, double Area) ResolveZone(ZoneRequest zone, List<Household> households)
    {
        if (zone.Type!.Equals("purok", StringComparison.OrdinalIgnoreCase))
        {
            var name = zone.Name!.Trim();
            var inside = households.Where(household => string.Equals(household.Zone?.Trim(), name, StringComparison.OrdinalIgnoreCase)).ToList();
            return (inside, 0);
        }

        if (zone.Type.Equals("circle", StringComparison.OrdinalIgnoreCase))
        {
            var inside = households.Where(household => GeoMath.DistanceMeters(zone.CenterLat!.Value, zone.CenterLng!.Value, (double)household.Latitude, (double)household.Longitude) <= zone.RadiusM!.Value).ToList();
            return (inside, Math.PI * zone.RadiusM!.Value * zone.RadiusM.Value / 1_000_000);
        }

        var polygon = zone.Points!;
        var insidePolygon = households.Where(household => GeoMath.PolygonContains(polygon, (double)household.Latitude, (double)household.Longitude)).ToList();
        return (insidePolygon, GeoMath.PolygonAreaKm2(polygon));
    }

    private async Task<ZonePreviewDto> MeasureZone(ZoneRequest zone)
    {
        var households = await _db.Households.AsNoTracking().ToListAsync();
        var (inside, area) = ResolveZone(zone, households);
        var memberCounts = await MemberCountsByHousehold();
        var residents = inside.Sum(household => memberCounts.TryGetValue(household.HouseholdId, out var count) ? count : 0);
        return new ZonePreviewDto(inside.Count, residents, Math.Round(area, 3));
    }

    /// <summary>Open reports whose incident coordinates (or purok) fall inside the target zone, by disaster type.</summary>
    private async Task<Dictionary<string, int>> OpenIncidentsInZone(ZoneRequest zone, CancellationToken cancellationToken)
    {
        var open = await (
            from report in _db.CasualtyReports.AsNoTracking()
            join household in _db.Households.AsNoTracking() on report.HouseholdId equals household.HouseholdId
            where report.Status == "Submitted" || report.Status == "Verified"
            select new { report.DisasterType, report.Latitude, report.Longitude, household.Zone }
        ).ToListAsync(cancellationToken);

        var inZone = zone.Type!.Equals("purok", StringComparison.OrdinalIgnoreCase)
            ? open.Where(report => string.Equals(report.Zone?.Trim(), zone.Name!.Trim(), StringComparison.OrdinalIgnoreCase)).ToList()
            : zone.Type.Equals("circle", StringComparison.OrdinalIgnoreCase)
                ? open.Where(report => GeoMath.DistanceMeters(zone.CenterLat!.Value, zone.CenterLng!.Value, (double)report.Latitude, (double)report.Longitude) <= zone.RadiusM!.Value).ToList()
                : open.Where(report => GeoMath.PolygonContains(zone.Points!, (double)report.Latitude, (double)report.Longitude)).ToList();

        return inZone
            .Where(report => !string.IsNullOrWhiteSpace(report.DisasterType))
            .GroupBy(report => report.DisasterType!)
            .OrderByDescending(group => group.Count())
            .ThenBy(group => group.Key)
            .Take(4)
            .ToDictionary(group => group.Key!, group => group.Count());
    }
}
