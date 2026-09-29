using System;
using System.IO;
using BackendApi.Data;
using Microsoft.AspNetCore.Builder;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddDbContext<AppDbContext>(options =>
{
    var connectionString = builder.Configuration.GetConnectionString("Default");

    if (string.IsNullOrWhiteSpace(connectionString) || connectionString.Contains("REPLACE_WITH_LOCAL_PASSWORD", StringComparison.OrdinalIgnoreCase))
    {
        var host = builder.Configuration["DB_HOST"] ?? "localhost";
        var database = builder.Configuration["DB_NAME"] ?? "barangay_reporting";
        var user = builder.Configuration["DB_USER"] ?? "root";
        var password = builder.Configuration["DB_PASSWORD"];

        if (string.IsNullOrWhiteSpace(password))
        {
            throw new InvalidOperationException("Set DB_PASSWORD or ConnectionStrings:Default locally before running the API.");
        }

        connectionString = $"Server={host};Database={database};User={user};Password={password};";
    }

    options.UseMySql(connectionString, ServerVersion.AutoDetect(connectionString));
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseDeveloperExceptionPage();
}

var uploadsPath = Path.Combine(builder.Environment.ContentRootPath, "uploads");
Directory.CreateDirectory(uploadsPath);
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(uploadsPath),
    RequestPath = "/uploads",
});

app.MapControllers();
app.Run();
