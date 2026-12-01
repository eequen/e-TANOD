using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using BackendApi.Data;
using BackendApi.Filters;
using BackendApi.Models;
using BackendApi.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace BackendApi.Controllers;

[ApiController]
[Route("api/[controller]")]
[ResidentAuthorize]
public class ReportsController : ControllerBase
{
    private static readonly string[] DisasterTypes = { "Fire", "Typhoon", "Landslide", "Flood" };

    private readonly AppDbContext _dbContext;
    private readonly BarangayBoundary _boundary;
    private readonly IWebHostEnvironment _environment;
    private readonly ReportNotifier _notifier;
    private readonly ILogger<ReportsController> _logger;

    public ReportsController(
        AppDbContext dbContext,
        BarangayBoundary boundary,
        IWebHostEnvironment environment,
        ReportNotifier notifier,
        ILogger<ReportsController> logger)
    {
        _dbContext = dbContext;
        _boundary = boundary;
        _environment = environment;
        _notifier = notifier;
        _logger = logger;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<CasualtyReportDto>>> GetReports()
    {
        var accountId = (int)HttpContext.Items[ResidentAuthorizeAttribute.AccountIdItem]!;
        var reports = await _dbContext.CasualtyReports
            .AsNoTracking()
            .Where(report => report.AccountId == accountId)
            .OrderByDescending(report => report.CreatedAt)
            .Select(ToDto())
            .ToListAsync();

        return Ok(reports);
    }

    /// <summary>Minimal, identity-free markers for active incidents on the resident safety map.</summary>
    [HttpGet("map")]
    public async Task<ActionResult<IEnumerable<ResidentMapReportDto>>> GetMapReports()
    {
        var reports = await _dbContext.CasualtyReports
            .AsNoTracking()
            .Where(report => report.Status == "Submitted" || report.Status == "Verified")
            .OrderByDescending(report => report.CreatedAt)
            .Select(report => new ResidentMapReportDto(
                report.Latitude, report.Longitude, report.PriorityTag, report.DisasterType))
            .ToListAsync();

        return Ok(reports);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<CasualtyReportDto>> GetReportById(int id)
    {
        var accountId = (int)HttpContext.Items[ResidentAuthorizeAttribute.AccountIdItem]!;
        var report = await _dbContext.CasualtyReports
            .AsNoTracking()
            .Where(item => item.ReportId == id && item.AccountId == accountId)
            .Select(ToDto())
            .FirstOrDefaultAsync();

        if (report is null)
        {
            return NotFound();
        }

        return Ok(report);
    }

    [HttpPost]
    public async Task<ActionResult<CasualtyReportDto>> CreateReport([FromBody] CreateCasualtyReportRequest request)
    {
        if (request is null)
        {
            return BadRequest("Report payload is required.");
        }

        var accountId = (int)HttpContext.Items[ResidentAuthorizeAttribute.AccountIdItem]!;
        var account = await _dbContext.Accounts
            .AsNoTracking()
            .Include(item => item.Member)
            .FirstOrDefaultAsync(item => item.AccountId == accountId);
        if (account?.Member is null)
        {
            return Forbid();
        }

        if (request.AccountId != accountId || request.HouseholdId != account.Member.HouseholdId)
        {
            return Forbid();
        }

        if (request.ClientSubmissionId is Guid submissionId)
        {
            var existing = await _dbContext.CasualtyReports
                .AsNoTracking()
                .FirstOrDefaultAsync(report => report.ClientSubmissionId == submissionId);
            if (existing is not null)
            {
                return existing.AccountId == accountId
                    ? Ok(ToDto(existing))
                    : Conflict("This report submission identifier is already in use.");
            }
        }

        // One open report per resident: a repeat submission is refused until the
        // barangay closes the previous one (Resolved or Rejected). This must stay
        // AFTER the idempotency block above, otherwise a harmless retry of an
        // existing submission would be rejected by its own report.
        var openReport = await _dbContext.CasualtyReports
            .AsNoTracking()
            .Where(report => report.AccountId == accountId &&
                             (report.Status == "Submitted" || report.Status == "Verified"))
            .OrderByDescending(report => report.ReportId)
            .Select(report => new { report.ReportId, report.Status })
            .FirstOrDefaultAsync();

        if (openReport is not null)
        {
            return Conflict(
                $"You already have an open report (T-{openReport.ReportId}) that is still {openReport.Status}. " +
                "Please wait for the barangay to verify or close it before sending another report.");
        }

        if (string.IsNullOrWhiteSpace(request.Description))
        {
            return BadRequest("Description is required.");
        }

        if (string.IsNullOrWhiteSpace(request.DisasterType) ||
            !DisasterTypes.Contains(request.DisasterType, StringComparer.OrdinalIgnoreCase))
        {
            return BadRequest("DisasterType must be one of: Fire, Typhoon, Landslide, Flood.");
        }

        var disasterType = DisasterTypes.First(type =>
            type.Equals(request.DisasterType, StringComparison.OrdinalIgnoreCase));

        if (request.Latitude is < -90m or > 90m || request.Longitude is < -180m or > 180m ||
            (request.Latitude == 0m && request.Longitude == 0m))
        {
            return BadRequest("Latitude must be between -90 and 90 and longitude between -180 and 180.");
        }

        // A report pinned outside the barangay is useless to responders:
        // refuse the request outright instead of storing it.
        if (!_boundary.Contains((double)request.Latitude, (double)request.Longitude))
        {
            return BadRequest(
                "This location is outside Barangay Tabangao Ambulong, so the report was not accepted. " +
                "If the incident is at your registered household, choose \"My household\" instead.");
        }

        if (!string.IsNullOrWhiteSpace(request.PriorityTag) &&
            !new[] { "Red", "Orange", "Green" }.Contains(request.PriorityTag, StringComparer.OrdinalIgnoreCase))
        {
            return BadRequest("PriorityTag must be Red, Orange, or Green.");
        }

        if (!string.IsNullOrWhiteSpace(request.PhotoUrl))
        {
            const string uploadPrefix = "/api/uploads/";
            var fileName = request.PhotoUrl.StartsWith(uploadPrefix, StringComparison.Ordinal)
                ? request.PhotoUrl[uploadPrefix.Length..]
                : string.Empty;
            var extension = System.IO.Path.GetExtension(fileName).ToLowerInvariant();
            if (!Guid.TryParseExact(System.IO.Path.GetFileNameWithoutExtension(fileName), "N", out _) ||
                !new[] { ".jpg", ".jpeg", ".png", ".webp", ".heic" }.Contains(extension) ||
                !string.Equals(System.IO.Path.GetFileName(fileName), fileName, StringComparison.Ordinal) ||
                !System.IO.File.Exists(System.IO.Path.Combine(_environment.ContentRootPath, "uploads", fileName)))
            {
                return BadRequest("The uploaded photo reference is invalid.");
            }
        }

        var priority = string.IsNullOrWhiteSpace(request.PriorityTag)
            ? "Green"
            : char.ToUpperInvariant(request.PriorityTag[0]) + request.PriorityTag.Substring(1).ToLowerInvariant();
        var report = new CasualtyReport
        {
            AccountId = accountId,
            HouseholdId = account.Member.HouseholdId,
            DisasterType = disasterType,
            PriorityTag = priority,
            Description = request.Description,
            Latitude = request.Latitude,
            Longitude = request.Longitude,
            PhotoUrl = request.PhotoUrl,
            ClientSubmissionId = request.ClientSubmissionId,
            CreatedAt = DateTime.UtcNow,
            Status = "Submitted",
        };

        _dbContext.CasualtyReports.Add(report);
        try
        {
            await _dbContext.SaveChangesAsync();
        }
        catch (DbUpdateException) when (request.ClientSubmissionId is Guid retrySubmissionId)
        {
            _dbContext.Entry(report).State = EntityState.Detached;
            var existing = await _dbContext.CasualtyReports
                .AsNoTracking()
                .FirstOrDefaultAsync(item => item.ClientSubmissionId == retrySubmissionId);
            if (existing is null) throw;
            return existing.AccountId == accountId
                ? Ok(ToDto(existing))
                : Conflict("This report submission identifier is already in use.");
        }

        await PublishArrivalAsync(report, account);

        return CreatedAtAction(nameof(GetReportById), new { id = report.ReportId }, ToDto(report));
    }

    /// <summary>
    /// Pushes a just-created report to every open admin dashboard (SSE stream).
    /// Best-effort: a notification failure must never fail the resident's submission.
    /// </summary>
    private async Task PublishArrivalAsync(CasualtyReport report, Account account)
    {
        try
        {
            var household = await _dbContext.Households.AsNoTracking()
                .FirstOrDefaultAsync(item => item.HouseholdId == report.HouseholdId);

            // Same grouping the dashboard uses, so the card links to the right cluster.
            var points = await _dbContext.CasualtyReports.AsNoTracking()
                .Select(item => new { item.ReportId, item.DisasterType, item.Status, item.Latitude, item.Longitude })
                .ToListAsync();
            var group = ClusterService.Group(points
                .Select(item => new ClusterPoint(
                    item.ReportId, item.DisasterType, item.Status,
                    (double)item.Latitude, (double)item.Longitude))
                .ToList())
                .FirstOrDefault(members => members.Contains(report.ReportId));
            var clusterId = ClusterService.ClusterId(group is { Count: > 0 } ? group[0] : report.ReportId);

            var member = account.Member;
            var reporterName = member is not null
                ? $"{member.FirstName} {member.LastName}"
                : account.Username ?? "Unknown";

            _notifier.Publish(new ReportArrival(
                report.ReportId,
                $"T-{report.ReportId}",
                clusterId,
                report.DisasterType,
                report.PriorityTag,
                report.Description,
                reporterName,
                household?.Zone,
                household?.Address,
                report.PhotoUrl,
                report.CreatedAt));
        }
        catch (Exception exception)
        {
            _logger.LogWarning(exception, "Could not push report {ReportId} to the admin stream.", report.ReportId);
        }
    }

    /// <summary>Resident-side confirmation that the issue has been handled.</summary>
    [HttpPost("{id:int}/resolve")]
    public async Task<ActionResult<CasualtyReportDto>> MarkResolved(int id)
    {
        var accountId = (int)HttpContext.Items[ResidentAuthorizeAttribute.AccountIdItem]!;
        var report = await _dbContext.CasualtyReports
            .FirstOrDefaultAsync(item => item.ReportId == id && item.AccountId == accountId);
        if (report is null) return NotFound();
        if (report.Status == "Rejected") return BadRequest("A rejected report cannot be marked resolved.");

        if (report.Status != "Resolved")
        {
            report.Status = "Resolved";
            report.ResolvedAt = DateTime.UtcNow;
            report.ResolvedBy = "resident";
            await _dbContext.SaveChangesAsync();
        }

        return Ok(ToDto(report));
    }

    private static System.Linq.Expressions.Expression<Func<CasualtyReport, CasualtyReportDto>> ToDto() =>
        report => new CasualtyReportDto(
            report.ReportId, report.AccountId, report.HouseholdId, report.DisasterType, report.PriorityTag,
            report.Description, report.Latitude, report.Longitude, report.PhotoUrl, report.Status, report.CreatedAt,
            report.Severity, report.ResponderName, report.AssignedAt, report.ResolvedAt, report.ResolvedBy);

    private static CasualtyReportDto ToDto(CasualtyReport report) =>
        new(report.ReportId, report.AccountId, report.HouseholdId, report.DisasterType, report.PriorityTag,
            report.Description, report.Latitude, report.Longitude, report.PhotoUrl, report.Status, report.CreatedAt,
            report.Severity, report.ResponderName, report.AssignedAt, report.ResolvedAt, report.ResolvedBy);
}
