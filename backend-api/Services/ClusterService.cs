using System;
using System.Collections.Generic;
using System.Linq;

namespace BackendApi.Services;

public readonly record struct ClusterPoint(int ReportId, string? DisasterType, string? Status, double Lat, double Lng);

/// <summary>
/// Union-find grouping of nearby reports: same disaster type, within 50 meters,
/// and in the same status category — an already-resolved (or rejected) report
/// never pulls a newer open report into its cluster; each stays its own group.
/// </summary>
public static class ClusterService
{
    public const double RadiusMeters = 50;

    public static string ClusterId(int smallestReportId) => $"C-{smallestReportId:D3}";

    /// <summary>
    /// Finds the group addressed by a cluster id. A cluster's id always comes from its
    /// smallest member, so resolving a cluster can merge it under a smaller neighbour's
    /// id and rename it. In that case the report the caller addressed is used to return
    /// its current group, so an open page or bookmarked link to the old id keeps working.
    /// </summary>
    public static List<int>? FindByClusterId(IReadOnlyList<List<int>> groups, string clusterId)
    {
        foreach (var group in groups)
            if (ClusterId(group[0]).Equals(clusterId, StringComparison.OrdinalIgnoreCase))
                return group;

        var separator = clusterId.IndexOf('-');
        if (separator > 0 && int.TryParse(clusterId[(separator + 1)..], out var reportId))
            foreach (var group in groups)
                if (group.Contains(reportId))
                    return group;

        return null;
    }

    private static bool IsOpen(string? status) => status is "Submitted" or "Verified";

    public static List<List<int>> Group(IReadOnlyList<ClusterPoint> points)
    {
        var parent = Enumerable.Range(0, points.Count).ToArray();

        int Find(int value)
        {
            while (parent[value] != value)
            {
                parent[value] = parent[parent[value]];
                value = parent[value];
            }
            return value;
        }

        for (var i = 0; i < points.Count; i++)
        for (var j = i + 1; j < points.Count; j++)
        {
            if (!string.Equals(points[i].DisasterType, points[j].DisasterType, StringComparison.OrdinalIgnoreCase)) continue;
            if (IsOpen(points[i].Status) != IsOpen(points[j].Status)) continue;
            if (GeoMath.DistanceMeters(points[i].Lat, points[i].Lng, points[j].Lat, points[j].Lng) > RadiusMeters) continue;

            var firstRoot = Find(i);
            var secondRoot = Find(j);
            if (firstRoot != secondRoot) parent[firstRoot] = secondRoot;
        }

        return Enumerable.Range(0, points.Count)
            .GroupBy(Find)
            .Select(group => group.Select(index => points[index].ReportId).OrderBy(id => id).ToList())
            .OrderBy(ids => ids[0])
            .ToList();
    }
}
