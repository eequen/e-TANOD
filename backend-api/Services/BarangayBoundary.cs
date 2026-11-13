using System.Collections.Generic;
using Microsoft.Extensions.Configuration;

namespace BackendApi.Services;

/// <summary>
/// Barangay boundary polygon loaded from configuration ("Barangay:Boundary",
/// pairs of [latitude, longitude] taken from
/// database/geodata/tabangao_ambulong_boundary.kml). Reports whose incident
/// coordinates fall outside this polygon are refused on submission (HTTP 400).
/// </summary>
public sealed class BarangayBoundary
{
    private readonly IReadOnlyList<GeoPoint> _points;

    public BarangayBoundary(IConfiguration configuration)
    {
        var pairs = configuration.GetSection("Barangay:Boundary").Get<List<double[]>>()
            ?? new List<double[]>();

        var points = new List<GeoPoint>();
        foreach (var pair in pairs)
        {
            if (pair is { Length: >= 2 } &&
                pair[0] is >= -90 and <= 90 &&
                pair[1] is >= -180 and <= 180)
            {
                points.Add(new GeoPoint(pair[0], pair[1]));
            }
        }

        _points = points;
    }

    /// <summary>
    /// False when the configuration is missing or malformed.
    /// </summary>
    public bool IsConfigured => _points.Count >= 3;

    /// <summary>
    /// True when the point lies inside the barangay. Fails open (always true)
    /// when the configuration is missing or malformed, so reports are never
    /// silently dropped.
    /// </summary>
    public bool Contains(double lat, double lng) =>
        !IsConfigured || GeoMath.PolygonContains(_points, lat, lng);
}
