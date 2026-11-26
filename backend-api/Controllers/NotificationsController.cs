using System;
using System.Threading;
using System.Threading.Tasks;
using BackendApi.Filters;
using BackendApi.Models;
using BackendApi.Services;
using Microsoft.AspNetCore.Mvc;

namespace BackendApi.Controllers;

[ApiController]
[Route("api/notifications")]
public class NotificationsController : ControllerBase
{
    private readonly PushNotificationService _push;

    public NotificationsController(PushNotificationService push)
    {
        _push = push;
    }

    /// <summary>Stores this device's Expo push token for the signed-in resident.</summary>
    [ResidentAuthorize]
    [HttpPost("register")]
    public async Task<ActionResult> RegisterPushToken(
        [FromBody] RegisterPushTokenRequest? request, CancellationToken cancellationToken)
    {
        var token = request?.PushToken?.Trim();
        var looksLikeExpoToken = token is not null &&
            (token.StartsWith("ExponentPushToken[", StringComparison.Ordinal) ||
             token.StartsWith("ExpoPushToken[", StringComparison.Ordinal));
        if (!looksLikeExpoToken || token!.Length > 300)
            return BadRequest("A valid push token is required.");

        var accountId = (int)HttpContext.Items[ResidentAuthorizeAttribute.AccountIdItem]!;
        await _push.RegisterAsync(accountId, token, cancellationToken);
        return Ok();
    }
}
