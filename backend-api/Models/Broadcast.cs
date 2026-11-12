using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json;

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

    /// <summary>When a queued broadcast should auto-publish; null for drafts and send-now records.</summary>
    [Column("scheduled_at")]
    public DateTime? ScheduledAt { get; set; }

    /// <summary>When the broadcast entered the resident feed; set on publish.</summary>
    [Column("sent_at")]
    public DateTime? SentAt { get; set; }

    [Column("created_by_account_id")]
    public int? CreatedByAccountId { get; set; }

    [Column("created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>Purok name when this bulletin targets a single purok; null for zone-wide or barangay-wide records.</summary>
    public string? PurokName()
    {
        if (!ZoneType.Equals("purok", StringComparison.OrdinalIgnoreCase)) return null;
        try
        {
            using var document = JsonDocument.Parse(ZoneJson);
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
