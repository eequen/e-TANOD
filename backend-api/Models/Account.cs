using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BackendApi.Models;

public class Account
{
    [Key]
    [Column("account_id")]
    public int AccountId { get; set; }

    [ForeignKey(nameof(Member))]
    [Column("member_id")]
    public int? MemberId { get; set; }

    [Column("username")]
    public string? Username { get; set; }

    [Column("email")]
    public string? Email { get; set; }

    [Column("password_hash")]
    public string? PasswordHash { get; set; }

    [Column("is_verified")]
    public bool IsVerified { get; set; }

    [Column("role")]
    public string Role { get; set; } = "resident";

    [Column("display_name")]
    public string? DisplayName { get; set; }

    [Column("position_title")]
    public string? PositionTitle { get; set; }

    public Member? Member { get; set; }
}
