using System;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using BackendApi.Data;
using BackendApi.Filters;
using BackendApi.Models;
using BackendApi.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BackendApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private const int MinPasswordLength = 8;
    private readonly AppDbContext _dbContext;

    public AuthController(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpPost("register")]
    public async Task<ActionResult<SessionResponse>> Register(
        [FromBody] RegisterRequest request, [FromServices] AdminTokenService tokens)
    {
        if (request is null || string.IsNullOrWhiteSpace(request.FullName))
        {
            return BadRequest("Full name is required.");
        }

        var mobile = NormalizeMobile(request.MobileNumber);
        if (mobile is null)
        {
            return BadRequest("Enter a valid mobile number (09XX XXX XXXX).");
        }

        var username = request.Username?.Trim();
        if (username is null || !Regex.IsMatch(username, @"^[a-zA-Z0-9._-]{3,30}$"))
        {
            return BadRequest("Username must be 3-30 characters using letters, numbers, periods, underscores, or hyphens.");
        }

        if (string.IsNullOrEmpty(request.Password) || request.Password.Length < MinPasswordLength)
        {
            return BadRequest($"Password must be at least {MinPasswordLength} characters.");
        }

        var candidates = await _dbContext.Members
            .Include(member => member.Household)
            .Where(member => member.ContactNumber == mobile)
            .ToListAsync();
        var member = candidates.FirstOrDefault(candidate => NameMatches(candidate, request.FullName));

        if (member is null)
        {
            return NotFound("We couldn't match these details to the barangay census records. Check your full name and mobile number.");
        }

        var residentAlreadyRegistered = await _dbContext.Accounts
            .AnyAsync(account => account.MemberId == member.MemberId);
        if (residentAlreadyRegistered)
        {
            return Conflict("An account already exists for this resident. Please log in instead.");
        }

        var usernameTaken = await _dbContext.Accounts.AnyAsync(account => account.Username == username);
        if (usernameTaken)
        {
            return Conflict("That username is already taken. Please choose another one.");
        }

        var account = new Account
        {
            MemberId = member.MemberId,
            Username = username,
            PasswordHash = PasswordHasher.Hash(request.Password),
            IsVerified = true,
            Role = "resident",
            Member = member,
        };

        _dbContext.Accounts.Add(account);
        await _dbContext.SaveChangesAsync();

        return StatusCode(StatusCodes.Status201Created, ToSession(account, tokens));
    }

    [HttpPost("login")]
    public async Task<ActionResult<SessionResponse>> Login(
        [FromBody] LoginRequest request, [FromServices] AdminTokenService tokens)
    {
        if (request is null || string.IsNullOrWhiteSpace(request.CensusId) || string.IsNullOrEmpty(request.Password))
        {
            return BadRequest("Census ID and password are required.");
        }

        var identifier = request.CensusId.Trim();
        var accounts = _dbContext.Accounts
            .Include(account => account.Member)
            .ThenInclude(member => member!.Household);
        Account? account = null;

        var mobile = NormalizeMobile(identifier);
        if (mobile is not null)
        {
            account = await accounts.FirstOrDefaultAsync(item => item.Member != null && item.Member.ContactNumber == mobile);
        }

        account ??= await accounts.FirstOrDefaultAsync(item => item.Username == identifier);
        if (account is null && int.TryParse(identifier, out var memberId))
        {
            account = await accounts.FirstOrDefaultAsync(item => item.MemberId == memberId);
        }

        if (account is null || !PasswordHasher.Verify(request.Password, account.PasswordHash))
        {
            return Unauthorized("Incorrect Census ID or password.");
        }

        return Ok(ToSession(account, tokens));
    }

    [HttpPost("change-password")]
    [ResidentAuthorize]
    public async Task<ActionResult> ChangePassword([FromBody] ChangePasswordRequest request)
    {
        if (request is null || string.IsNullOrEmpty(request.CurrentPassword) || string.IsNullOrEmpty(request.NewPassword))
        {
            return BadRequest("Current and new password are required.");
        }

        if (request.NewPassword.Length < MinPasswordLength)
        {
            return BadRequest($"Password must be at least {MinPasswordLength} characters.");
        }

        if (!HttpContext.Items.TryGetValue(ResidentAuthorizeAttribute.AccountIdItem, out var accountId) ||
            accountId is not int authenticatedAccountId || authenticatedAccountId != request.AccountId)
        {
            return Unauthorized("Sign in required.");
        }

        var account = await _dbContext.Accounts.FirstOrDefaultAsync(item => item.AccountId == authenticatedAccountId);
        if (account is null || account.Role != "resident")
        {
            return NotFound("Account not found.");
        }

        if (!PasswordHasher.Verify(request.CurrentPassword, account.PasswordHash))
        {
            return Unauthorized("Current password is incorrect.");
        }

        account.PasswordHash = PasswordHasher.Hash(request.NewPassword);
        await _dbContext.SaveChangesAsync();
        return Ok(new { message = "Password updated." });
    }

    [HttpPost("admin-login")]
    public async Task<ActionResult<AdminSessionResponse>> AdminLogin(
        [FromBody] AdminLoginRequest request, [FromServices] AdminTokenService tokens)
    {
        if (request is null || string.IsNullOrWhiteSpace(request.OfficialId) || string.IsNullOrEmpty(request.Password))
        {
            return BadRequest("Official ID and password are required.");
        }

        var officialId = request.OfficialId.Trim();
        var account = await _dbContext.Accounts
            .FirstOrDefaultAsync(item => item.Role == "admin" && item.Username == officialId);

        if (account is null || !PasswordHasher.Verify(request.Password, account.PasswordHash))
        {
            return Unauthorized("Incorrect Official ID or password.");
        }

        var expiresAt = DateTimeOffset.UtcNow.AddHours(8);
        return Ok(new AdminSessionResponse(
            tokens.Issue(account.AccountId, expiresAt),
            expiresAt.UtcDateTime,
            account.AccountId,
            account.Username ?? officialId,
            account.DisplayName ?? account.Username ?? officialId,
            account.PositionTitle));
    }

    private static SessionResponse ToSession(Account account, AdminTokenService tokens)
    {
        var member = account.Member;
        var household = member?.Household;
        var expiresAt = DateTimeOffset.UtcNow.AddHours(8);
        return new SessionResponse(
            account.AccountId,
            account.Role,
            account.IsVerified,
            member is null ? null : new MemberInfo(member.MemberId, member.FirstName, member.LastName, member.ContactNumber),
            household is null ? null : new HouseholdInfo(household.HouseholdId, household.Address, household.Zone, household.Latitude, household.Longitude),
            tokens.Issue(account.AccountId, expiresAt),
            expiresAt.UtcDateTime);
    }

    private static string? NormalizeMobile(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return null;
        }

        var digits = Regex.Replace(input, @"\D", "");
        if (digits.Length == 12 && digits.StartsWith("639", StringComparison.Ordinal))
        {
            return "0" + digits.Substring(2);
        }

        if (digits.Length == 10 && digits.StartsWith("9", StringComparison.Ordinal))
        {
            return "0" + digits;
        }

        return digits.Length == 11 && digits.StartsWith("09", StringComparison.Ordinal) ? digits : null;
    }

    private static bool NameMatches(Member member, string fullName)
    {
        var submitted = Tokens(fullName).ToHashSet();
        return Tokens(member.FirstName).All(submitted.Contains) && Tokens(member.LastName).All(submitted.Contains);
    }

    private static string[] Tokens(string value) => Regex.Split(value.ToLowerInvariant(), @"[^\p{L}\p{N}]+")
        .Where(token => token.Length > 0)
        .ToArray();
}