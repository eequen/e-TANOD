using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using BackendApi.Data;
using BackendApi.Filters;
using BackendApi.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BackendApi.Controllers;

[ApiController]
[Route("api/[controller]")]
[AccountAuthorize]
public class MembersController : ControllerBase
{
    private readonly AppDbContext _dbContext;

    public MembersController(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<HouseholdMemberDto>>> GetMembers([FromQuery] int? householdId)
    {
        var accountId = (int)HttpContext.Items[AccountAuthorizeAttribute.AccountIdItem]!;
        var role = (string)HttpContext.Items[AccountAuthorizeAttribute.RoleItem]!;
        var query = _dbContext.Members.AsNoTracking();

        if (role == "resident")
        {
            var ownHouseholdId = await _dbContext.Accounts
                .Where(account => account.AccountId == accountId)
                .Select(account => account.Member!.HouseholdId)
                .SingleAsync();
            if (householdId.HasValue && householdId.Value != ownHouseholdId)
            {
                return Forbid();
            }
            query = query.Where(member => member.HouseholdId == ownHouseholdId);
        }
        else if (householdId.HasValue)
        {
            query = query.Where(member => member.HouseholdId == householdId.Value);
        }

        var members = await query
            .OrderBy(member => member.MemberId)
            .Select(member => new HouseholdMemberDto(
                member.MemberId, member.HouseholdId, member.FirstName, member.LastName, member.Sex, member.Age,
                member.RelationshipToHead, member.IsSeniorCitizen, member.IsPwd, member.ContactNumber,
                member.Household!.HeadOfFamilyId == member.MemberId))
            .ToListAsync();

        return Ok(members);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<HouseholdMemberDto>> GetMemberById(int id)
    {
        var accountId = (int)HttpContext.Items[AccountAuthorizeAttribute.AccountIdItem]!;
        var role = (string)HttpContext.Items[AccountAuthorizeAttribute.RoleItem]!;
        var member = await _dbContext.Members
            .AsNoTracking()
            .Where(item => item.MemberId == id)
            .Select(item => new HouseholdMemberDto(
                item.MemberId, item.HouseholdId, item.FirstName, item.LastName, item.Sex, item.Age,
                item.RelationshipToHead, item.IsSeniorCitizen, item.IsPwd, item.ContactNumber,
                item.Household!.HeadOfFamilyId == item.MemberId))
            .FirstOrDefaultAsync();

        if (member is null)
        {
            return NotFound();
        }

        if (role == "resident")
        {
            var ownHouseholdId = await _dbContext.Accounts
                .Where(account => account.AccountId == accountId)
                .Select(account => account.Member!.HouseholdId)
                .SingleAsync();
            if (member.HouseholdId != ownHouseholdId)
            {
                return Forbid();
            }
        }

        return Ok(member);
    }

    /// <summary>All safe-status rows for a household (residents: own household only).</summary>
    [HttpGet("safe-status")]
    public async Task<ActionResult<IEnumerable<MemberSafeStatusDto>>> GetSafeStatus([FromQuery] int? householdId)
    {
        var accountId = (int)HttpContext.Items[AccountAuthorizeAttribute.AccountIdItem]!;
        var role = (string)HttpContext.Items[AccountAuthorizeAttribute.RoleItem]!;

        if (role == "resident")
        {
            var ownHouseholdId = await _dbContext.Accounts
                .Where(account => account.AccountId == accountId)
                .Select(account => account.Member!.HouseholdId)
                .SingleAsync();
            if (householdId.HasValue && householdId.Value != ownHouseholdId)
            {
                return Forbid();
            }
            householdId = ownHouseholdId;
        }

        var query = _dbContext.MemberSafeStatus.AsNoTracking();
        if (householdId.HasValue)
        {
            query = query.Where(status =>
                _dbContext.Members.Any(member =>
                    member.MemberId == status.MemberId && member.HouseholdId == householdId.Value));
        }

        var statuses = await query
            .OrderBy(status => status.MemberId)
            .Select(status => new MemberSafeStatusDto(
                status.MemberId, status.IsSafe, status.VerifiedByHead, status.VerifiedAt,
                status.MarkedAt, status.MarkedBySelf))
            .ToListAsync();

        return Ok(statuses);
    }

    /// <summary>Sets a safe/unsafe status: a resident for themselves, or the family
    /// head on behalf of another household member (e.g. members without an account).
    /// A head-set status counts as verified by head.</summary>
    [HttpPost("{id:int}/safe-status")]
    public async Task<ActionResult<MemberSafeStatusDto>> SetSafeStatus(int id, [FromBody] SafeStatusUpdate request)
    {
        var accountId = (int)HttpContext.Items[AccountAuthorizeAttribute.AccountIdItem]!;

        var member = await _dbContext.Members
            .AsNoTracking()
            .FirstOrDefaultAsync(item => item.MemberId == id);
        if (member is null)
        {
            return NotFound();
        }

        var ownMemberId = await _dbContext.Accounts
            .Where(account => account.AccountId == accountId)
            .Select(account => account.MemberId)
            .SingleAsync();

        var isSelf = ownMemberId == id;
        var isHeadOfThisHousehold = false;
        if (!isSelf && ownMemberId.HasValue)
        {
            var householdHeadId = await _dbContext.Households
                .Where(household => household.HouseholdId == member.HouseholdId)
                .Select(household => household.HeadOfFamilyId)
                .SingleAsync();
            isHeadOfThisHousehold = householdHeadId == ownMemberId;
        }
        if (!isSelf && !isHeadOfThisHousehold)
        {
            return Forbid();
        }

        var now = DateTime.UtcNow;
        var status = await _dbContext.MemberSafeStatus.FindAsync(id);
        if (status is null)
        {
            status = new MemberSafeStatus { MemberId = id };
            _dbContext.MemberSafeStatus.Add(status);
        }

        status.IsSafe = request.IsSafe;
        status.MarkedAt = now;
        status.MarkedBySelf = isSelf;
        if (isSelf)
        {
            // A new self-report replaces any earlier head verification.
            status.VerifiedByHead = false;
            status.VerifiedAt = null;
            status.VerifiedByMemberId = null;
        }
        else
        {
            // The head asserted this status themselves, so it is verified.
            status.VerifiedByHead = true;
            status.VerifiedAt = now;
            status.VerifiedByMemberId = ownMemberId;
        }

        await _dbContext.SaveChangesAsync();

        return Ok(new MemberSafeStatusDto(
            status.MemberId, status.IsSafe, status.VerifiedByHead, status.VerifiedAt,
            status.MarkedAt, status.MarkedBySelf));
    }

    /// <summary>The family head verifies (or withdraws verification of) a member's safe status.</summary>
    [HttpPut("{id:int}/safe-status/verify")]
    public async Task<ActionResult<MemberSafeStatusDto>> VerifySafeStatus(int id, [FromBody] VerifyStatusRequest request)
    {
        var accountId = (int)HttpContext.Items[AccountAuthorizeAttribute.AccountIdItem]!;

        var member = await _dbContext.Members
            .AsNoTracking()
            .FirstOrDefaultAsync(item => item.MemberId == id);
        if (member is null)
        {
            return NotFound();
        }

        var headMemberId = await _dbContext.Accounts
            .Where(account => account.AccountId == accountId)
            .Select(account => account.MemberId)
            .SingleAsync();
        var householdHeadId = await _dbContext.Households
            .Where(household => household.HouseholdId == member.HouseholdId)
            .Select(household => household.HeadOfFamilyId)
            .SingleAsync();
        if (headMemberId is null || householdHeadId != headMemberId)
        {
            return Forbid();
        }

        var status = await _dbContext.MemberSafeStatus.FindAsync(id);
        if (status is null)
        {
            status = new MemberSafeStatus
            {
                MemberId = id,
                MarkedAt = null,
                MarkedBySelf = false,
            };
            _dbContext.MemberSafeStatus.Add(status);
        }

        status.VerifiedByHead = request.Verified;
        status.VerifiedAt = request.Verified ? DateTime.UtcNow : null;
        status.VerifiedByMemberId = request.Verified ? headMemberId : null;

        await _dbContext.SaveChangesAsync();

        return Ok(new MemberSafeStatusDto(
            status.MemberId, status.IsSafe, status.VerifiedByHead, status.VerifiedAt,
            status.MarkedAt, status.MarkedBySelf));
    }
}
