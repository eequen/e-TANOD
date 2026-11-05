namespace BackendApi.Models;

public record RegisterRequest(string? FullName, string? MobileNumber, string? Username, string? Password);

public record LoginRequest(string? CensusId, string? Password);

public record ChangePasswordRequest(int AccountId, string? CurrentPassword, string? NewPassword);

public record MemberInfo(int MemberId, string FirstName, string LastName, string? ContactNumber);

public record HouseholdInfo(int HouseholdId, string Address, string? Zone, decimal Latitude, decimal Longitude);

public record SessionResponse(
    int AccountId,
    string Role,
    bool IsVerified,
    MemberInfo? Member,
    HouseholdInfo? Household);