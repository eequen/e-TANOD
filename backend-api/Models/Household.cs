using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BackendApi.Models;

public class Household
{
    [Key]
    [Column("household_id")]
    public int HouseholdId { get; set; }

    [Required]
    [Column("address")]
    public string Address { get; set; } = string.Empty;

    [Column("zone")]
    public string? Zone { get; set; }

    [Column("latitude")]
    public decimal Latitude { get; set; }

    [Column("longitude")]
    public decimal Longitude { get; set; }

    [Column("head_of_family_id")]
    public int? HeadOfFamilyId { get; set; }

    [Column("num_members")]
    public int? NumMembers { get; set; }

    public ICollection<Member>? Members { get; set; }
}
