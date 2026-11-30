using System;

namespace BackendApi.Models;

public record RegisterRequest(string? FullName, string? MobileNumber, string? Username, string? Password);

public record LoginRequest(string? CensusId, string? Password);

/// <summary>Stores this device's Expo push token for push notifications.</summary>
public record RegisterPushTokenRequest(string? PushToken);

public record ChangePasswordRequest(int AccountId, string? CurrentPassword, string? NewPassword);

public record MemberInfo(int MemberId, string FirstName, string LastName, string? ContactNumber);

public record HouseholdInfo(int HouseholdId, string Address, string? Zone, decimal Latitude, decimal Longitude);

public record SessionResponse(
    int AccountId,
    string Role,
    bool IsVerified,
    MemberInfo? Member,
    HouseholdInfo? Household,
    string Token,
    DateTime ExpiresAt);

public record HouseholdMemberDto(
    int MemberId, int HouseholdId, string FirstName, string LastName, string? Sex, int? Age,
    string? RelationshipToHead, bool IsSeniorCitizen, bool IsPwd, string? ContactNumber, bool IsHead);

/// <summary>Safety flag for one household member (self-reported, head-verifiable).</summary>
public record MemberSafeStatusDto(
    int MemberId, bool IsSafe, bool VerifiedByHead, DateTime? VerifiedAt, DateTime? MarkedAt, bool MarkedBySelf);

/// <summary>Resident marks their own safe/unsafe status.</summary>
public record SafeStatusUpdate(bool IsSafe);

/// <summary>Family head verifies (or un-verifies) a member's safe status.</summary>
public record VerifyStatusRequest(bool Verified);

public record HouseholdDto(
    int HouseholdId, string Address, string? Zone, decimal Latitude, decimal Longitude);

public record CasualtyReportDto(
    int ReportId, int AccountId, int HouseholdId, string? DisasterType, string PriorityTag,
    string? Description, decimal Latitude, decimal Longitude, string? PhotoUrl, string Status, DateTime CreatedAt,
    string? Severity, string? ResponderName, DateTime? AssignedAt, DateTime? ResolvedAt, string? ResolvedBy);

public record ResidentMapReportDto(decimal Latitude, decimal Longitude, string PriorityTag, string? DisasterType);

public record CreateCasualtyReportRequest(
    int AccountId, int HouseholdId, string? DisasterType, string? PriorityTag, string? Description,
    decimal Latitude, decimal Longitude, string? PhotoUrl, Guid? ClientSubmissionId);