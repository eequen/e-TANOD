using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BackendApi.Models;

/// <summary>Self-reported safety flag for a household member, verifiable by the family head.</summary>
public class MemberSafeStatus
{
    [Key]
    [Column("member_id")]
    public int MemberId { get; set; }

    [Column("is_safe")]
    public bool IsSafe { get; set; }

    [Column("marked_at")]
    public DateTime? MarkedAt { get; set; }

    [Column("marked_by_self")]
    public bool MarkedBySelf { get; set; } = true;

    [Column("verified_by_head")]
    public bool VerifiedByHead { get; set; }

    [Column("verified_at")]
    public DateTime? VerifiedAt { get; set; }

    [ForeignKey(nameof(VerifiedByMember))]
    [Column("verified_by_member_id")]
    public int? VerifiedByMemberId { get; set; }

    public Member? VerifiedByMember { get; set; }
}
