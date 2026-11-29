using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BackendApi.Models;

/// <summary>A shelter shown on the resident map and in the Pre-Disaster Toolkit.</summary>
public class EvacuationCenter
{
    [Key]
    [Column("center_id")]
    public int CenterId { get; set; }

    [Column("name")]
    public string Name { get; set; } = "";

    [Column("address")]
    public string? Address { get; set; }

    [Column("latitude")]
    public decimal Latitude { get; set; }

    [Column("longitude")]
    public decimal Longitude { get; set; }

    [Column("capacity")]
    public int? Capacity { get; set; }

    /// <summary>school | coliseum | community_center | church | municipal_hall | barangay_hall | covered_court | other</summary>
    [Column("facility_type")]
    public string FacilityType { get; set; } = "school";

    [Column("contact_number")]
    public string? ContactNumber { get; set; }

    [Column("barangay")]
    public string? Barangay { get; set; }

    [Column("municipality")]
    public string Municipality { get; set; } = "Batangas City";

    [Column("is_active")]
    public bool IsActive { get; set; } = true;

    [Column("created_at")]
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
