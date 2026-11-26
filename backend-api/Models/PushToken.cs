using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BackendApi.Models;

/// <summary>An Expo push token registered by a resident's device.</summary>
public class PushToken
{
    [Key]
    [Column("push_token_id")]
    public int PushTokenId { get; set; }

    [Column("account_id")]
    public int AccountId { get; set; }

    /// <summary>Expo push token; unique across all devices.</summary>
    [Column("expo_push_token")]
    public string ExpoPushToken { get; set; } = string.Empty;

    /// <summary>Purok snapshot from the resident's household; null when unknown.</summary>
    [Column("purok")]
    public string? Purok { get; set; }

    [Column("created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [Column("last_seen_at")]
    public DateTime LastSeenAt { get; set; } = DateTime.UtcNow;
}
