using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using BackendApi.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace BackendApi.Services;

/// <summary>
/// Publishes queued broadcasts whose scheduled time has arrived, so scheduling works
/// without an external cron or queue service.
/// </summary>
public sealed class BroadcastPublishWorker : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromSeconds(30);

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<BroadcastPublishWorker> _logger;

    public BroadcastPublishWorker(IServiceScopeFactory scopeFactory, ILogger<BroadcastPublishWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                var now = DateTime.UtcNow;
                var due = await db.Broadcasts
                    .Where(broadcast => broadcast.Status == "Queued"
                        && broadcast.ScheduledAt != null && broadcast.ScheduledAt <= now)
                    .ToListAsync(stoppingToken);
                if (due.Count > 0)
                {
                    foreach (var broadcast in due)
                    {
                        broadcast.Status = "Sent";
                        broadcast.SentAt = now;
                    }
                    await db.SaveChangesAsync(stoppingToken);
                    _logger.LogInformation("Published {Count} scheduled broadcast(s).", due.Count);

                    var push = scope.ServiceProvider.GetRequiredService<PushNotificationService>();
                    foreach (var broadcast in due)
                    {
                        await push.PublishBroadcastAsync(broadcast, stoppingToken);
                    }
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception exception)
            {
                _logger.LogError(exception, "Scheduled broadcast publish pass failed.");
            }

            try
            {
                await Task.Delay(Interval, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }
}
