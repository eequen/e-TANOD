using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using BackendApi.Data;
using BackendApi.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BackendApi.Controllers;

/// <summary>Public broadcast bulletins; this feed contains only published alert content.</summary>
[ApiController]
[Route("api/broadcasts")]
public class BroadcastsController : ControllerBase
{
    private readonly AppDbContext _dbContext;

    public BroadcastsController(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet]
    public async Task<ActionResult<List<BroadcastFeedDto>>> GetBroadcasts([FromQuery] int limit = 20)
    {
        var rows = await _dbContext.Broadcasts.AsNoTracking()
            .Where(item => item.Status == "Sent")
            .OrderByDescending(item => item.SentAt ?? item.CreatedAt)
            .Take(Math.Clamp(limit, 1, 50))
            .ToListAsync();
        return Ok(rows
            .Select(item => new BroadcastFeedDto(
                item.BroadcastId, item.Kind, item.Title, item.Message, PurokName(item), item.CreatedAt, item.SentAt))
            .ToList());
    }

    /// <summary>Purok name when the bulletin targets one purok; null means barangay-wide.</summary>
    private static string? PurokName(Broadcast broadcast)
    {
        if (!broadcast.ZoneType.Equals("purok", StringComparison.OrdinalIgnoreCase)) return null;
        try
        {
            using var document = JsonDocument.Parse(broadcast.ZoneJson);
            foreach (var property in document.RootElement.EnumerateObject())
                if (property.Name.Equals("name", StringComparison.OrdinalIgnoreCase))
                    return property.Value.GetString();
        }
        catch (JsonException)
        {
            // Malformed zone payload: treat the bulletin as barangay-wide rather than dropping it.
        }
        return null;
    }
}
