using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BackendApi.Models;

/// <summary>A responder (tanod / rescue volunteer) an official can assign to reports.</summary>
public class Responder
{
    [Key]
    [Column("responder_id")]
    public int ResponderId { get; set; }

    [Column("name")]
    public string Name { get; set; } = string.Empty;

    [Column("contact")]
    public string? Contact { get; set; }

    [Column("created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
