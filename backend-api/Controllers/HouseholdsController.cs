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
public class HouseholdsController : ControllerBase
{
    private readonly AppDbContext _dbContext;

    public HouseholdsController(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Household>>> GetHouseholds()
    {
        var households = await _dbContext.Households
            .AsNoTracking()
            .OrderBy(h => h.HouseholdId)
            .Take(20)
            .ToListAsync();

        return Ok(households);
    }
}
