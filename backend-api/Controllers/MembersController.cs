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
                member.RelationshipToHead, member.IsSeniorCitizen, member.IsPwd, member.ContactNumber))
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
                item.RelationshipToHead, item.IsSeniorCitizen, item.IsPwd, item.ContactNumber))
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
}
