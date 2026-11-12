using System;
using System.Collections.Generic;
using System.Linq;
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
                item.BroadcastId, item.Kind, item.Title, item.Message, item.PurokName(), item.CreatedAt, item.SentAt))
            .ToList());
    }
}
