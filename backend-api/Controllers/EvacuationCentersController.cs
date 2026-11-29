using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using BackendApi.Data;
using BackendApi.Filters;
using BackendApi.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Mvc;

namespace BackendApi.Controllers;

/// <summary>Evacuation centers near the resident. Public data (no resident\n/// identifiers), but read requires a signed-in account like other resident\n/// data endpoints.</summary>
[ApiController]
[Route("api/[controller]")]
[AccountAuthorize]
public class EvacuationCentersController : ControllerBase
{
    private readonly AppDbContext _dbContext;

    public EvacuationCentersController(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    /// <summary>All active evacuation centers. Pass <c>lat</c>/<c>lng</c> to get\n/// <c>distanceMeters</c> and nearest-to-farthest ordering; without them the\n/// list is ordered by name.</summary>
    [HttpGet]
    public async Task<ActionResult<IEnumerable<EvacuationCenterDto>>> GetCenters(
        [FromQuery] double? lat,
        [FromQuery] double? lng,
        [FromQuery] int? limit)
    {
        var query = _dbContext.EvacuationCenters
            .AsNoTracking()
            .Where(center => center.IsActive);

        var centers = await query
            .Select(center => new { center, hasRef = lat.HasValue && lng.HasValue })
            .ToListAsync();

        List<EvacuationCenterDto> result;
        if (lat.HasValue && lng.HasValue)
        {
            var referenceLat = lat.Value;
            var referenceLng = lng.Value;
            result = centers
                .Select(item => ToDto(item.center, HaversineMeters(referenceLat, referenceLng,
                    (double)item.center.Latitude, (double)item.center.Longitude)))
                .OrderBy(item => item.DistanceMeters)
                .ToList();
        }
        else
        {
            result = centers
                .Select(item => ToDto(item.center, null))
                .OrderBy(item => item.Name)
                .ToList();
        }

        if (limit.HasValue && limit.Value > 0)
        {
            result = result.Take(limit.Value).ToList();
        }

        return Ok(result);
    }

    /// <summary>Nearest active evacuation centers from a GPS point, nearest first.</summary>
    [HttpGet("nearest")]
    public async Task<ActionResult<IEnumerable<EvacuationCenterDto>>> GetNearest(
        [FromQuery] double lat,
        [FromQuery] double lng,
        [FromQuery] int limit = 10)
    {
        if (lat is < -90 or > 90 || lng is < -180 or > 180)
        {
            return BadRequest("Invalid coordinates.");
        }
        if (limit <= 0) limit = 10;
        if (limit > 50) limit = 50;

        var centers = await _dbContext.EvacuationCenters
            .AsNoTracking()
            .Where(center => center.IsActive)
            .ToListAsync();

        var result = centers
            .Select(center => ToDto(center, HaversineMeters(lat, lng,
                (double)center.Latitude, (double)center.Longitude)))
            .OrderBy(item => item.DistanceMeters)
            .Take(limit)
            .ToList();

        return Ok(result);
    }

    private static EvacuationCenterDto ToDto(EvacuationCenter center, double? distanceMeters) =>
        new(center.CenterId, center.Name, center.Address, center.Latitude, center.Longitude,
            center.Capacity, center.FacilityType, center.ContactNumber, center.Barangay,
            center.Municipality, distanceMeters);

    /// <summary>Great-circle distance in meters between two WGS84 points.</summary>
    internal static double HaversineMeters(double lat1, double lng1, double lat2, double lng2)
    {
        const double earthRadiusMeters = 6_371_000;
        static double ToRad(double degrees) => degrees * Math.PI / 180;
        var dLat = ToRad(lat2 - lat1);
        var dLng = ToRad(lng2 - lng1);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
              + Math.Cos(ToRad(lat1)) * Math.Cos(ToRad(lat2))
              * Math.Sin(dLng / 2) * Math.Sin(dLng / 2);
        var c = 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
        return earthRadiusMeters * c;
    }
}