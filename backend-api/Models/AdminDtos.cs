using System;
using System.Collections.Generic;
using BackendApi.Services;

namespace BackendApi.Models;

public record AdminLoginRequest(string? OfficialId, string? Password);
public record AdminSessionResponse(string Token, DateTime ExpiresAt, int AccountId, string Username, string DisplayName, string? Position);

public record AdminReportDto(
    int ReportId, string Ticket, string ClusterId, string? DisasterType, string Priority, string Status,
    string? Description, decimal Latitude, decimal Longitude, string? PhotoUrl, DateTime CreatedAt,
    int AccountId, string ReporterName, string? Zone, string? Address,
    string? Severity, string? ResponderName, DateTime? AssignedAt, DateTime? ResolvedAt, string? ResolvedBy);

public record UpdateSeverityRequest(string? Severity);
public record AssignResponderRequest(int? ResponderId);
public record ResponderDto(int ResponderId, string Name, string? Contact, DateTime CreatedAt);
public record CreateResponderRequest(string? Name, string? Contact);

public record ClusterDto(
    string ClusterId, string? DisasterType, string Priority, string Status, int ReportCount, int PendingCount,
    double CenterLatitude, double CenterLongitude, double RadiusMeters, string? Zone, string? Address,
    DateTime FirstReportedAt, DateTime LatestReportedAt, List<AdminReportDto> Reports);

public record ReporterStatsDto(int AccountId, string Name, int Total, int Accepted, int Rejected, string TicketId);
public record ClusterDetailDto(ClusterDto Cluster, ReporterStatsDto? TopReporter);
public record UpdateStatusRequest(string? Status);
public record AdminSummaryDto(int Total, int Pending, int Verified, int Resolved, int Rejected, int ActiveClusters, string? LatestAdvisory);
public record VerifiedClusterDto(string ClusterId, string? DisasterType, string? Zone, int ReportCount, string Status);

public record OfficialReportDto(
    string Disaster, string From, string To, DateTime GeneratedAt, int ReportCount, int VerifiedReports,
    int AffectedFamilies, int AffectedPersons, List<VerifiedClusterDto> VerifiedClusters, string PreparedBy);

public record CensusHouseholdDto(
    int HouseholdId, string Address, string? Zone, string? HeadName, int Residents, int Seniors, int Pwd,
    decimal Latitude, decimal Longitude);
public record CensusDto(int Households, int Residents, int Seniors, int Pwd, List<CensusHouseholdDto> Items);

public record ZoneRequest(string? Type, double? CenterLat, double? CenterLng, double? RadiusM, List<GeoPoint>? Points, string? Name);
public record ZonePreviewDto(int Households, int Residents, double AreaKm2);
public record CreateBroadcastRequest(string? Kind, string? Title, string? Message, ZoneRequest? Zone, DateTime? ScheduledAt, bool? SendNow);
public record BroadcastDto(
    int BroadcastId, string Kind, string Title, string Message, string ZoneType, string? ZoneName,
    int Households, int Residents, double AreaKm2, string Status, DateTime CreatedAt, DateTime? ScheduledAt, DateTime? SentAt);

/// <summary>Published bulletin and its target area for the resident safety map; excludes delivery internals.</summary>
public record BroadcastFeedDto(
    int BroadcastId, string Kind, string Title, string Message, string? ZoneName, BroadcastZoneDto? Zone,
    DateTime CreatedAt, DateTime? SentAt);

public record BroadcastZoneDto(
    string Type, double? CenterLat, double? CenterLng, double? RadiusM, List<GeoPoint>? Points, string? Name);

// --- AI situation report -------------------------------------------------

public record SituationReportRequest(string? Disaster, string? From, string? To);

/// <summary>Answer returned by the ai-service: a language-model brief or a data draft.</summary>
public record SituationReportDto(string Mode, string? Model, string Brief, DateTime GeneratedAt, string? Note);

/// <summary>Context posted to the ai-service (POST /brief). Serialised camelCase.</summary>
public record SituationContext(
    string Barangay, string City, string Province, DateTime GeneratedAt,
    SituationPeriod Period, SituationTotals Totals,
    List<SituationCount> ByDisaster, List<SituationCount> ByZone, List<SituationCount> ByPriority,
    List<SituationCluster> Clusters, List<SituationReportItem> RecentReports,
    SituationCensus Census, SituationVulnerable VulnerableAffected);

public record SituationPeriod(string Disaster, string From, string To);

public record SituationTotals(
    int Reports, int Counted, int Pending, int Verified, int Resolved, int Rejected,
    int AffectedFamilies, int AffectedPersons, int ActiveClusters);

public record SituationCount(string Key, int Reports, int Persons, int Pending);
public record SituationCluster(string ClusterId, string? DisasterType, string? Zone, int ReportCount, string Priority, string Status);
public record SituationReportItem(string Ticket, string? Zone, string? DisasterType, string Priority, string Status, DateTime CreatedAt);
public record SituationCensus(int Households, int Residents, int Seniors, int Pwd);
public record SituationVulnerable(int Seniors, int Pwd);

// --- AI broadcast draft ---------------------------------------------------

public record BroadcastDraftRequest(string? Kind, ZoneRequest? Zone);

/// <summary>Answer returned by the ai-service: a drafted title and message.</summary>
public record BroadcastDraftDto(string Title, string Message, string? Note);

/// <summary>Context posted to the ai-service (POST /broadcast). Serialised camelCase.</summary>
public record BroadcastContext(
    string Kind, string Barangay, string City, string Province, DateTime GeneratedAt,
    BroadcastLocation Location, Dictionary<string, int> Incidents);

/// <summary>Target zone resolved from the drawn coordinates, plus aggregate reach.</summary>
public record BroadcastLocation(
    string Type, List<string> Puroks, double? CenterLat, double? CenterLng, double? RadiusM,
    double AreaKm2, int Households, int Residents);
