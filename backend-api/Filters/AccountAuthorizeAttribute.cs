using System;
using System.Linq;
using System.Threading.Tasks;
using BackendApi.Data;
using BackendApi.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace BackendApi.Filters;

[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class AccountAuthorizeAttribute : Attribute, IAsyncActionFilter
{
    public const string AccountIdItem = "AccountId";
    public const string RoleItem = "AccountRole";

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var http = context.HttpContext;
        var header = http.Request.Headers.Authorization.ToString();
        if (!header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            context.Result = new UnauthorizedObjectResult("Sign in required.");
            return;
        }

        var accountId = http.RequestServices.GetRequiredService<AdminTokenService>().Validate(header[7..].Trim());
        if (accountId is null)
        {
            context.Result = new UnauthorizedObjectResult("Session expired. Please sign in again.");
            return;
        }

        var db = http.RequestServices.GetRequiredService<AppDbContext>();
        var account = await db.Accounts.AsNoTracking()
            .Where(item => item.AccountId == accountId.Value)
            .Select(item => new { item.AccountId, item.Role, item.MemberId, item.IsVerified })
            .FirstOrDefaultAsync();
        if (account is null ||
            (account.Role != "admin" && account.Role != "resident") ||
            (account.Role == "resident" && (account.MemberId is null || !account.IsVerified)))
        {
            context.Result = new ObjectResult("Account access required.") { StatusCode = StatusCodes.Status403Forbidden };
            return;
        }

        http.Items[AccountIdItem] = account.AccountId;
        http.Items[RoleItem] = account.Role;
        await next();
    }
}
