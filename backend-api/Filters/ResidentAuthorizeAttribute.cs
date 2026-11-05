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
public sealed class ResidentAuthorizeAttribute : Attribute, IAsyncActionFilter
{
    public const string AccountIdItem = "ResidentAccountId";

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
        var isResident = await db.Accounts.AsNoTracking()
            .AnyAsync(account => account.AccountId == accountId.Value && account.Role == "resident" &&
                account.MemberId != null && account.IsVerified);
        if (!isResident)
        {
            context.Result = new ObjectResult("Resident access required.") { StatusCode = StatusCodes.Status403Forbidden };
            return;
        }

        http.Items[AccountIdItem] = accountId.Value;
        await next();
    }
}
