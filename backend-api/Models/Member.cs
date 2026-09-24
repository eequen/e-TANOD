using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BackendApi.Models;

public class Member
{
    [Key]
    [Column("member_id")]
    public int MemberId { get; set; }

    [ForeignKey(nameof(Household))]
    [Column("household_id")]
    public int HouseholdId { get; set; }

    [Column("first_name")]
    public string FirstName { get; set; } = string.Empty;

    [Column("last_name")]
    public string LastName { get; set; } = string.Empty;

    [Column("sex")]
    public string? Sex { get; set; }

    [Column("age")]
    public int? Age { get; set; }

    [Column("birthdate")]
    public DateTime? Birthdate { get; set; }

    [Column("contact_number")]
    public string? ContactNumber { get; set; }

    [Column("relationship_to_head")]
    public string? RelationshipToHead { get; set; }

    [Column("is_senior_citizen")]
    public bool IsSeniorCitizen { get; set; }

    [Column("is_pwd")]
    public bool IsPwd { get; set; }

    public Household? Household { get; set; }
}
