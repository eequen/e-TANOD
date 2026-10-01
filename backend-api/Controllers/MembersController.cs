using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using BackendApi.Data;
using BackendApi.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BackendApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MembersController : ControllerBase
{
    private readonly AppDbContext _dbContext;

    public MembersController(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Member>>> GetMembers([FromQuery] int? householdId)
    {
        var query = _dbContext.Members.AsNoTracking();
        if (householdId.HasValue)
        {
            query = query.Where(m => m.HouseholdId == householdId.Value);
        }

        var members = await query
            .OrderBy(m => m.MemberId)
            .ToListAsync();

        return Ok(members);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Member>> GetMemberById(int id)
    {
        var member = await _dbContext.Members
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.MemberId == id);

        if (member is null)
        {
            return NotFound();
        }

        return Ok(member);
    }
}
