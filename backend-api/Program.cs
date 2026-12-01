using System;
using System.Collections.Generic;
using System.Threading.RateLimiting;
using BackendApi.Data;
using BackendApi.Services;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddProblemDetails();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("api", context =>
    {
        // Behind a hosting proxy (Render) every request shows the proxy's own
        // IP, which would put ALL clients in one shared 120/min bucket. Use
        // the rightmost X-Forwarded-For hop — the value the trusted proxy
        // appended — so each real device gets its own budget. Direct local
        // connections have no such header and keep using RemoteIpAddress.
        var forwarded = context.Request.Headers["X-Forwarded-For"].ToString();
        var client = context.Connection.RemoteIpAddress?.ToString();
        if (!string.IsNullOrWhiteSpace(forwarded))
        {
            var hops = forwarded.Split(
                ',',
                StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            if (hops.Length > 0) client = hops[^1];
        }

        return RateLimitPartition.GetFixedWindowLimiter(
            client ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 120,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true,
            });
    });
});
builder.Services.AddCors(options => options.AddPolicy("Dashboard", policy =>
{
    var origins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
        ?? new[] { "http://localhost:3000" };

    policy.WithOrigins(origins)
        .AllowAnyHeader()
        .AllowAnyMethod();
}));
builder.Services.AddSingleton(new AdminTokenService(builder.Configuration["Admin:TokenSecret"]));
builder.Services.AddHttpClient("ai-brief", client => client.Timeout = TimeSpan.FromSeconds(45));
builder.Services.AddHttpClient("expo-push", client => client.Timeout = TimeSpan.FromSeconds(20));
builder.Services.AddSingleton<AiBriefService>();
builder.Services.AddScoped<PushNotificationService>();
builder.Services.AddSingleton<BarangayBoundary>();
builder.Services.AddSingleton<ReportNotifier>();
builder.Services.AddHostedService<BroadcastPublishWorker>();
builder.Services.AddDbContext<AppDbContext>(options =>
{
    // Supabase's dashboard copies a postgresql:// URI, but Npgsql only parses
    // keyword pairs ("Host=...;Port=..."). Convert URIs so pasting the URI
    // straight from Supabase works; keyword strings pass through untouched.
    static string NormalizePostgresUri(string value)
    {
        if (!value.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) &&
            !value.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
        {
            return value; // already keyword format
        }

        var uri = new Uri(value);
        var parts = new List<string> { $"Host={uri.Host}" };
        if (uri.Port > 0) parts.Add($"Port={uri.Port}");
        var database = uri.AbsolutePath.Trim('/');
        if (database.Length > 0) parts.Add($"Database={database}");

        var userInfo = uri.UserInfo;
        var colonIndex = userInfo.IndexOf(':');
        if (colonIndex >= 0)
        {
            parts.Add($"Username={Uri.UnescapeDataString(userInfo[..colonIndex])}");
            parts.Add($"Password={Uri.UnescapeDataString(userInfo[(colonIndex + 1)..])}");
        }
        else if (userInfo.Length > 0)
        {
            parts.Add($"Username={Uri.UnescapeDataString(userInfo)}");
        }

        foreach (var pair in uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var kv = pair.Split('=', 2);
            if (kv.Length != 2 || !kv[0].Equals("sslmode", StringComparison.OrdinalIgnoreCase)) continue;
            var sslMode = kv[1].Replace("-", "").ToLowerInvariant() switch
            {
                "disable" => "Disable",
                "allow" => "Allow",
                "prefer" => "Prefer",
                "require" => "Require",
                "verifyca" => "VerifyCA",
                "verifyfull" => "VerifyFull",
                _ => null,
            };
            if (sslMode != null) parts.Add($"SSL Mode={sslMode}");
        }

        return string.Join(";", parts) + ";";
    }

    var connectionString = builder.Configuration.GetConnectionString("Default");

    if (string.IsNullOrWhiteSpace(connectionString) || connectionString.Contains("REPLACE_WITH", StringComparison.OrdinalIgnoreCase))
    {
        // Supabase Postgres (preferred) or any Postgres host.
        // Set SUPABASE_DB_URL directly, or DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD.
        var supabaseUrl = builder.Configuration["SUPABASE_DB_URL"];
        if (!string.IsNullOrWhiteSpace(supabaseUrl))
        {
            connectionString = supabaseUrl;
        }
        else
        {
            var host = builder.Configuration["DB_HOST"] ?? "localhost";
            var port = builder.Configuration["DB_PORT"] ?? "5432";
            var database = builder.Configuration["DB_NAME"] ?? "postgres";
            var user = builder.Configuration["DB_USER"] ?? "postgres";
            var password = builder.Configuration["DB_PASSWORD"];

            if (string.IsNullOrWhiteSpace(password))
            {
                throw new InvalidOperationException("Set SUPABASE_DB_URL or DB_PASSWORD (or ConnectionStrings:Default) locally before running the API.");
            }

            connectionString = $"Host={host};Port={port};Database={database};Username={user};Password={password};SSL Mode=Require;Trust Server Certificate=true;";
        }
    }

    connectionString = NormalizePostgresUri(connectionString);

    if (!connectionString.Contains("Timeout", StringComparison.OrdinalIgnoreCase))
        connectionString += ";Timeout=60;Command Timeout=60";
    if (!connectionString.Contains("Maximum Pool Size", StringComparison.OrdinalIgnoreCase))
        connectionString += ";Maximum Pool Size=5;Minimum Pool Size=0";
    if (!connectionString.Contains("Keepalive", StringComparison.OrdinalIgnoreCase))
        connectionString += ";Keepalive=30";

    options.UseNpgsql(connectionString);
});

var app = builder.Build();

app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
{
    var exception = context.Features.Get<IExceptionHandlerFeature>()?.Error;
    if (exception is not null)
    {
        app.Logger.LogError(exception, "Unhandled exception while processing request.");
    }

    context.Response.StatusCode = StatusCodes.Status500InternalServerError;
    await context.Response.WriteAsJsonAsync(new { detail = "Something went wrong. Please try again." });
}));
app.UseCors("Dashboard");
app.UseRateLimiter();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.MapControllers().RequireRateLimiting("api");
app.Run();
