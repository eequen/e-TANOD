using System;
using System.Collections.Generic;
using System.Threading.Channels;
using BackendApi.Models;

namespace BackendApi.Services;

/// <summary>
/// One newly submitted report, pushed to every open dashboard stream.
/// Serialised camelCase (JsonSerializerDefaults.Web) to match the
/// dashboard's ReportArrival type.
/// </summary>
public record ReportArrival(
    int ReportId,
    string Ticket,
    string ClusterId,
    string? DisasterType,
    string Priority,
    string? Description,
    string ReporterName,
    string? Zone,
    string? Address,
    string? PhotoUrl,
    DateTime CreatedAt);

/// <summary>
/// In-process fan-out of new reports to the admin SSE streams
/// (GET /api/admin/reports/stream). Each subscriber gets its own bounded
/// channel that drops its oldest event when full, so a stalled dashboard tab
/// can never block or slow a resident's report submission.
/// </summary>
public sealed class ReportNotifier
{
    private readonly object _gate = new();
    private readonly List<Channel<ReportArrival>> _subscribers = new();

    public Channel<ReportArrival> Subscribe()
    {
        var channel = Channel.CreateBounded<ReportArrival>(new BoundedChannelOptions(8)
        {
            SingleReader = true,
            SingleWriter = false,
            FullMode = BoundedChannelFullMode.DropOldest,
        });
        lock (_gate) _subscribers.Add(channel);
        return channel;
    }

    public void Unsubscribe(Channel<ReportArrival> channel)
    {
        lock (_gate) _subscribers.Remove(channel);
        channel.Writer.TryComplete();
    }

    /// <summary>Non-blocking delivery; channels whose reader already closed are pruned.</summary>
    public void Publish(ReportArrival arrival)
    {
        lock (_gate)
        {
            _subscribers.RemoveAll(channel => !channel.Writer.TryWrite(arrival));
        }
    }
}
