using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BackendApi.Models;

public class Broadcast
{
    [Key]
    [Column("broadcast_id")]
    public int BroadcastId { get; set; }

    [Column("kind")]
    public string Kind { get; set; } = "Advisory";

    [Column("title")]
    public string Title { get; set; } = string.Empty;

    [Column("message")]
    public string Message { get; set; } = string.Empty;

    [Column("zone_type")]
    public string ZoneType { get; set; } = "circle";

    [Column("zone_json")]
    public string ZoneJson { get; set; } = "{}";

    [Column("households")]
    public int Households { get; set; }

    [Column("residents")]
    public int Residents { get; set; }

    [Column("area_km2")]
    public double AreaKm2 { get; set; }

    [Column("status")]
    public string Status { get; set; } = "Queued";

    [Column("created_by_account_id")]
    public int? CreatedByAccountId { get; set; }

    [Column("created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
