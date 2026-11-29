using System;

namespace BackendApi.Models;

/// <summary>A shelter shown on the resident map and in the Pre-Disaster Toolkit.</summary>
public class EvacuationCenter
{
    public int CenterId { get; set; }
    public string Name { get; set; } = "";
    public string? Address { get; set; }
    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }
    public int? Capacity { get; set; }
    /// <summary>school | coliseum | community_center | church | municipal_hall | barangay_hall | covered_court | other</summary>
    public string FacilityType { get; set; } = "school";
    public string? ContactNumber { get; set; }
    public string? Barangay { get; set; }
    public string Municipality { get; set; } = "Batangas City";
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>Evacuation center with computed distance (meters) from the reference point.</summary>
public record EvacuationCenterDto(
    int CenterId,
    string Name,
    string? Address,
    decimal Latitude,
    decimal Longitude,
    int? Capacity,
    string FacilityType,
    string? ContactNumber,
    string? Barangay,
    string Municipality,
    double? DistanceMeters);
