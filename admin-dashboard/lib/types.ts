export type Priority = "Red" | "Orange" | "Green";
export type ReportStatus = "Submitted" | "Verified" | "Resolved" | "Rejected";
export type Severity = "Minor" | "Moderate" | "Severe";

export type AdminReport = {
  reportId: number;
  ticket: string;
  clusterId: string;
  disasterType: string | null;
  priority: Priority;
  status: ReportStatus;
  description: string | null;
  latitude: number;
  longitude: number;
  photoUrl: string | null;
  createdAt: string;
  accountId: number;
  reporterName: string;
  zone: string | null;
  address: string | null;
  severity: Severity | null;
  responderName: string | null;
  assignedAt: string | null;
  resolvedAt: string | null;
  resolvedBy: "resident" | "admin" | null;
};

/**
 * One report pushed over GET /api/admin/reports/stream the moment a resident
 * submits it. Mirrors the backend's ReportArrival record (camelCase JSON).
 */
export type ReportArrival = {
  reportId: number;
  ticket: string;
  clusterId: string;
  disasterType: string | null;
  priority: Priority;
  description: string | null;
  reporterName: string;
  zone: string | null;
  address: string | null;
  photoUrl: string | null;
  createdAt: string;
};

export type Responder = {
  responderId: number;
  name: string;
  contact: string | null;
  createdAt: string;
};

export type Cluster = {
  clusterId: string;
  disasterType: string | null;
  priority: Priority;
  status: ReportStatus;
  reportCount: number;
  pendingCount: number;
  centerLatitude: number;
  centerLongitude: number;
  radiusMeters: number;
  zone: string | null;
  address: string | null;
  firstReportedAt: string;
  latestReportedAt: string;
  reports: AdminReport[];
};

export type ClusterDetail = {
  cluster: Cluster;
  topReporter: { accountId: number; name: string; total: number; accepted: number; rejected: number; ticketId: string } | null;
};

export type Summary = {
  total: number;
  pending: number;
  verified: number;
  resolved: number;
  rejected: number;
  activeClusters: number;
  latestAdvisory: string | null;
};

export type OfficialReport = {
  disaster: string;
  from: string;
  to: string;
  generatedAt: string;
  reportCount: number;
  verifiedReports: number;
  affectedFamilies: number;
  affectedPersons: number;
  verifiedClusters: { clusterId: string; disasterType: string | null; zone: string | null; reportCount: number; status: string }[];
  preparedBy: string;
};

export type CensusHousehold = {
  householdId: number;
  address: string;
  zone: string | null;
  headName: string | null;
  residents: number;
  seniors: number;
  pwd: number;
  latitude: number;
  longitude: number;
};
export type Census = { households: number; residents: number; seniors: number; pwd: number; items: CensusHousehold[] };
export type ZonePreview = { households: number; residents: number; areaKm2: number };

export type SituationBrief = {
  mode: "ai" | "fallback";
  model: string | null;
  brief: string;
  generatedAt: string;
  note: string | null;
};

/** Drafted title and message for the compose screen (AI-written or template fallback). */
export type BroadcastDraft = { title: string; message: string; note: string | null };

export type Broadcast = {
  broadcastId: number;
  kind: string;
  title: string;
  message: string;
  zoneType: string;
  zoneName: string | null;
  households: number;
  residents: number;
  areaKm2: number;
  status: string;
  createdAt: string;
  scheduledAt: string | null;
  sentAt: string | null;
};
