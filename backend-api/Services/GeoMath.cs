using System;
using System.Collections.Generic;

namespace BackendApi.Services;

public readonly record struct GeoPoint(double Lat, double Lng);

public static class GeoMath
{
    private const double EarthRadiusM = 6_371_000;

    public static double DistanceMeters(double lat1, double lng1, double lat2, double lng2)
    {
        var dLat = ToRad(lat2 - lat1);
        var dLng = ToRad(lng2 - lng1);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                Math.Cos(ToRad(lat1)) * Math.Cos(ToRad(lat2)) * Math.Sin(dLng / 2) * Math.Sin(dLng / 2);
        return EarthRadiusM * 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
    }

    public static bool PolygonContains(IReadOnlyList<GeoPoint> polygon, double lat, double lng)
    {
        var inside = false;
        for (int i = 0, j = polygon.Count - 1; i < polygon.Count; j = i++)
        {
            var current = polygon[i];
            var previous = polygon[j];
            var crosses = (current.Lat > lat) != (previous.Lat > lat) &&
                          lng < (previous.Lng - current.Lng) * (lat - current.Lat) / (previous.Lat - current.Lat) + current.Lng;
            if (crosses) inside = !inside;
        }
        return inside;
    }

    public static double PolygonAreaKm2(IReadOnlyList<GeoPoint> polygon)
    {
        if (polygon.Count < 3) return 0;
        var lat0 = 0.0;
        foreach (var point in polygon) lat0 += point.Lat;
        lat0 /= polygon.Count;
        var metersPerDegreeLatitude = 110_574.0;
        var metersPerDegreeLongitude = 111_320.0 * Math.Cos(ToRad(lat0));
        double sum = 0;
        for (int i = 0, j = polygon.Count - 1; i < polygon.Count; j = i++)
        {
            sum += (polygon[j].Lng * metersPerDegreeLongitude) * (polygon[i].Lat * metersPerDegreeLatitude) -
                   (polygon[i].Lng * metersPerDegreeLongitude) * (polygon[j].Lat * metersPerDegreeLatitude);
        }
        return Math.Abs(sum) / 2 / 1_000_000;
    }

    private static double ToRad(double degrees) => degrees * Math.PI / 180;
}
