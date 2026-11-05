using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using BackendApi.Data;
using BackendApi.Models;
using BackendApi.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BackendApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ReportsController : ControllerBase
{
    private static readonly string[] DisasterTypes = { "Fire", "Typhoon", "Landslide", "Flood" };

    private readonly AppDbContext _dbContext;
    private readonly BarangayBoundary _boundary;

    public ReportsController(AppDbContext dbContext, BarangayBoundary boundary)
    {
        _dbContext = dbContext;
        _boundary = boundary;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<CasualtyReport>>> GetReports()
    {
        var reports = await _dbContext.CasualtyReports
            .AsNoTracking()
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        return Ok(reports);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<CasualtyReport>> GetReportById(int id)
    {
        var report = await _dbContext.CasualtyReports
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.ReportId == id);

        if (report is null)
        {
            return NotFound();
        }

        return Ok(report);
    }

    [HttpPost]
    public async Task<ActionResult<CasualtyReport>> CreateReport([FromBody] CasualtyReport report)
    {
        if (report is null)
        {
            return BadRequest("Report payload is required.");
        }

        if (report.AccountId <= 0 || report.HouseholdId <= 0)
        {
            return BadRequest("AccountId and HouseholdId are required.");
        }

        if (string.IsNullOrWhiteSpace(report.Description))
        {
            return BadRequest("Description is required.");
        }

        if (string.IsNullOrWhiteSpace(report.DisasterType) ||
            !DisasterTypes.Contains(report.DisasterType, StringComparer.OrdinalIgnoreCase))
        {
            return BadRequest("DisasterType must be one of: Fire, Typhoon, Landslide, Flood.");
        }

        report.DisasterType = DisasterTypes.First(type =>
            type.Equals(report.DisasterType, StringComparison.OrdinalIgnoreCase));

        if (report.Latitude is < -90m or > 90m || report.Longitude is < -180m or > 180m ||
            (report.Latitude == 0m && report.Longitude == 0m))
        {
            return BadRequest("Latitude must be between -90 and 90 and longitude between -180 and 180.");
        }

        if (!string.IsNullOrWhiteSpace(report.PriorityTag) &&
            !new[] { "Red", "Orange", "Green" }.Contains(report.PriorityTag, StringComparer.OrdinalIgnoreCase))
        {
            return BadRequest("PriorityTag must be Red, Orange, or Green.");
        }

        var account = await _dbContext.Accounts
            .AsNoTracking()
            .Include(a => a.Member)
            .FirstOrDefaultAsync(a => a.AccountId == report.AccountId);
        var hasHousehold = await _dbContext.Households.AnyAsync(h => h.HouseholdId == report.HouseholdId);

        if (account is null)
        {
            return BadRequest("Account does not exist.");
        }

        if (!hasHousehold)
        {
            return BadRequest("Household does not exist.");
        }

        if (account.Member is not null && account.Member.HouseholdId != report.HouseholdId)
        {
            return BadRequest("Residents may only report incidents for their own household.");
        }

        report.CreatedAt = DateTime.UtcNow;
        // Reports whose incident coordinates fall outside the barangay boundary
        // are rejected automatically — no manual check needed. Household-based
        // reports always sit on census coordinates inside the boundary.
        report.Status = _boundary.Contains((double)report.Latitude, (double)report.Longitude)
            ? "Submitted"
            : "Rejected";
        report.PriorityTag = string.IsNullOrWhiteSpace(report.PriorityTag)
            ? "Green"
            : char.ToUpperInvariant(report.PriorityTag[0]) + report.PriorityTag.Substring(1).ToLowerInvariant();

        _dbContext.CasualtyReports.Add(report);
        await _dbContext.SaveChangesAsync();

        return CreatedAtAction(nameof(GetReportById), new { id = report.ReportId }, report);
    }
}
