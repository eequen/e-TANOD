using System;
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
public sealed class AdminAuthorizeAttribute : Attribute, IAsyncActionFilter
{
    public const string AccountIdItem = "AdminAccountId";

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
        var isAdmin = await db.Accounts.AsNoTracking().AnyAsync(a => a.AccountId == accountId.Value && a.Role == "admin");
        if (!isAdmin)
        {
            context.Result = new ObjectResult("Admin access required.") { StatusCode = StatusCodes.Status403Forbidden };
            return;
        }

        http.Items[AccountIdItem] = accountId.Value;
        await next();
    }
}
