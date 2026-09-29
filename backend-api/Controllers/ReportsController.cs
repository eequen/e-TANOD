using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using BackendApi.Data;
using BackendApi.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BackendApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ReportsController : ControllerBase
{
    private static readonly string[] DisasterTypes = { "Fire", "Typhoon", "Landslide", "Flood" };

    private readonly AppDbContext _dbContext;

    public ReportsController(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<CasualtyReport>>> GetReports()
    {
        var reports = await _dbContext.CasualtyReports
            .AsNoTracking()
            .OrderByDescending(r => r.CreatedAt)
            .Take(20)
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

        if (string.IsNullOrWhiteSpace(report.DisasterType) ||
            !DisasterTypes.Contains(report.DisasterType, StringComparer.OrdinalIgnoreCase))
        {
            return BadRequest("DisasterType must be one of: Fire, Typhoon, Landslide, Flood.");
        }

        report.DisasterType = DisasterTypes.First(type =>
            type.Equals(report.DisasterType, StringComparison.OrdinalIgnoreCase));

        if (report.Latitude == 0m && report.Longitude == 0m)
        {
            return BadRequest("Valid latitude and longitude are required.");
        }

        var hasAccount = await _dbContext.Accounts.AnyAsync(a => a.AccountId == report.AccountId);
        var hasHousehold = await _dbContext.Households.AnyAsync(h => h.HouseholdId == report.HouseholdId);

        if (!hasAccount)
        {
            return BadRequest("Account does not exist.");
        }

        if (!hasHousehold)
        {
            return BadRequest("Household does not exist.");
        }

        report.CreatedAt = DateTime.UtcNow;
        report.Status ??= "Submitted";
        report.PriorityTag ??= "Green";

        _dbContext.CasualtyReports.Add(report);
        await _dbContext.SaveChangesAsync();

        return CreatedAtAction(nameof(GetReportById), new { id = report.ReportId }, report);
    }
}
