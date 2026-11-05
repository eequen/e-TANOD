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
public class HouseholdsController : ControllerBase
{
    private readonly AppDbContext _dbContext;

    public HouseholdsController(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<HouseholdDto>>> GetHouseholds()
    {
        var accountId = (int)HttpContext.Items[AccountAuthorizeAttribute.AccountIdItem]!;
        var role = (string)HttpContext.Items[AccountAuthorizeAttribute.RoleItem]!;
        var query = _dbContext.Households.AsNoTracking();
        if (role == "resident")
        {
            var ownHouseholdId = await _dbContext.Accounts
                .Where(account => account.AccountId == accountId)
                .Select(account => account.Member!.HouseholdId)
                .SingleAsync();
            query = query.Where(household => household.HouseholdId == ownHouseholdId);
        }

        var households = await query
            .OrderBy(household => household.HouseholdId)
            .Select(household => new HouseholdDto(
                household.HouseholdId, household.Address, household.Zone, household.Latitude, household.Longitude))
            .ToListAsync();

        return Ok(households);
    }
}
