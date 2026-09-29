using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BackendApi.Models;

public class CasualtyReport
{
    [Key]
    [Column("report_id")]
    public int ReportId { get; set; }

    [ForeignKey(nameof(Account))]
    [Column("account_id")]
    public int AccountId { get; set; }

    [ForeignKey(nameof(Household))]
    [Column("household_id")]
    public int HouseholdId { get; set; }

    [Column("disaster_type")]
    public string? DisasterType { get; set; }

    [Column("priority_tag")]
    public string PriorityTag { get; set; } = "Green";

    [Column("description")]
    public string? Description { get; set; }

    [Column("latitude")]
    public decimal Latitude { get; set; }

    [Column("longitude")]
    public decimal Longitude { get; set; }

    [Column("photo_url")]
    public string? PhotoUrl { get; set; }

    [Column("status")]
    public string Status { get; set; } = "Submitted";

    [Column("created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Account? Account { get; set; }
    public Household? Household { get; set; }
}
