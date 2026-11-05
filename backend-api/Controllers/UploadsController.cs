using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using BackendApi.Data;
using BackendApi.Filters;
using BackendApi.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BackendApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UploadsController : ControllerBase
{
    private const long MaxBytes = 10 * 1024 * 1024;
    private static readonly string[] AllowedExtensions = { ".jpg", ".jpeg", ".png", ".webp", ".heic" };
    private readonly IWebHostEnvironment _environment;
    private readonly AppDbContext _dbContext;

    public UploadsController(IWebHostEnvironment environment, AppDbContext dbContext)
    {
        _environment = environment;
        _dbContext = dbContext;
    }

    [HttpPost("photo")]
    [ResidentAuthorize]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MaxBytes)]
    public async Task<IActionResult> UploadPhoto(IFormFile file)
    {
        if (file is null || file.Length == 0)
        {
            return BadRequest("A photo file is required.");
        }

        if (file.Length > MaxBytes)
        {
            return BadRequest("Photo must be 10 MB or smaller.");
        }

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!AllowedExtensions.Contains(extension))
        {
            return BadRequest("Only JPG, PNG, WEBP or HEIC photos are allowed.");
        }

        var uploadsPath = Path.Combine(_environment.ContentRootPath, "uploads");
        Directory.CreateDirectory(uploadsPath);
        var fileName = $"{Guid.NewGuid():N}{extension}";
        await using (var stream = System.IO.File.Create(Path.Combine(uploadsPath, fileName)))
        {
            await file.CopyToAsync(stream);
        }

        return Ok(new { photoUrl = $"/api/uploads/{fileName}" });
    }

    [HttpGet("{fileName}")]
    public async Task<IActionResult> GetPhoto(string fileName, [FromServices] AdminTokenService tokens)
    {
        if (!Guid.TryParseExact(Path.GetFileNameWithoutExtension(fileName), "N", out _) ||
            !string.Equals(Path.GetFileName(fileName), fileName, StringComparison.Ordinal))
        {
            return NotFound();
        }

        var extension = Path.GetExtension(fileName).ToLowerInvariant();
        if (!AllowedExtensions.Contains(extension))
        {
            return NotFound();
        }

        var header = Request.Headers.Authorization.ToString();
        if (!header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            return Unauthorized("Sign in required.");
        }

        var accountId = tokens.Validate(header[7..].Trim());
        if (accountId is null)
        {
            return Unauthorized("Session expired. Please sign in again.");
        }

        var account = await _dbContext.Accounts.AsNoTracking()
            .Where(item => item.AccountId == accountId.Value)
            .Select(item => new { item.AccountId, item.Role, item.IsVerified })
            .FirstOrDefaultAsync();
        if (account is null || (account.Role != "admin" && account.Role != "resident") ||
            (account.Role == "resident" && !account.IsVerified))
        {
            return Forbid();
        }

        var currentPath = $"/api/uploads/{fileName}";
        var legacyPath = $"/uploads/{fileName}";
        var linkedReport = await _dbContext.CasualtyReports.AsNoTracking()
            .AnyAsync(report =>
                (report.PhotoUrl == currentPath || report.PhotoUrl == legacyPath) &&
                (account.Role == "admin" || report.AccountId == account.AccountId));
        if (!linkedReport)
        {
            return NotFound();
        }

        var path = Path.Combine(_environment.ContentRootPath, "uploads", fileName);
        if (!System.IO.File.Exists(path))
        {
            return NotFound();
        }

        return PhysicalFile(path, extension switch
        {
            ".png" => "image/png",
            ".webp" => "image/webp",
            ".heic" => "image/heic",
            _ => "image/jpeg",
        });
    }
}
