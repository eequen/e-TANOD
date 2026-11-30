import axios, { AxiosError, AxiosRequestConfig } from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { DeviceEventEmitter, Platform } from "react-native";

const API_PORT = 5123;
const STORED_BASE_URL_KEY = "etanod.api.baseUrl";
const PROBE_TIMEOUT_MS = 1500;

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function envBaseUrl(): string | null {
  const raw = process.env.EXPO_PUBLIC_API_URL;
  const value = raw ? normalizeBaseUrl(raw) : "";
  return value.length > 0 ? value : null;
}

function defaultBaseUrls(): string[] {
  // The Android emulator reaches the host PC at 10.0.2.2; web and the iOS
  // simulator run on the PC itself, so localhost is right there.
  if (Platform.OS === "android") {
    return [`http://10.0.2.2:${API_PORT}`, `http://localhost:${API_PORT}`];
  }
  return [`http://localhost:${API_PORT}`];
}

async function probeHealth(baseUrl: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl}/api/health`, {
      method: "GET",
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

let activeBaseUrl: string | null = null;
let resolving: Promise<string> | null = null;
let residentToken: string | null = null;
// Bumped when a URL is chosen deliberately (manual save, re-probe) so a slow
// in-flight probe can never overwrite it.
let resolveGeneration = 0;

// The host the device used to reach Metro is the computer running the API —
// deriving the URL from it makes a plain `npm start` (no env var) work on any
// device without configuration.
function metroHostCandidate(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig?.debuggerHost;
  if (!hostUri) return null;
  const authority = hostUri.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").split("/")[0];
  const host = authority.split(":")[0];
  if (!host || host.startsWith("[")) return null; // empty or IPv6 literal
  return `http://${host}:${API_PORT}`;
}

// Pick the first URL that actually answers /api/health on this device:
// last-known-working URL (survives Metro restarts without EXPO_PUBLIC_API_URL),
// then the env var, then the Metro host, then platform defaults. Never throws;
// if nothing answers, returns the best guess WITHOUT remembering it so the
// next launch re-probes.
async function pickHealthyBaseUrl(): Promise<string> {
  const generation = resolveGeneration;
  const candidates: string[] = [];
  try {
    const stored = await AsyncStorage.getItem(STORED_BASE_URL_KEY);
    if (stored) candidates.push(normalizeBaseUrl(stored));
  } catch {
    // Storage unavailable — fall through to the other candidates.
  }
  const fromEnv = envBaseUrl();
  if (fromEnv) candidates.push(fromEnv);
  const fromMetro = metroHostCandidate();
  if (fromMetro) candidates.push(fromMetro);
  candidates.push(...defaultBaseUrls());

  let first: string | null = null;
  const tried = new Set<string>();
  for (const candidate of candidates) {
    if (!candidate || tried.has(candidate)) continue;
    tried.add(candidate);
    if (first === null) first = candidate;
    if (await probeHealth(candidate)) {
      if (generation === resolveGeneration) {
        activeBaseUrl = candidate;
        AsyncStorage.setItem(STORED_BASE_URL_KEY, candidate).catch(() => undefined);
      }
      return candidate;
    }
  }
  const guess = first ?? `http://localhost:${API_PORT}`;
  if (generation === resolveGeneration) activeBaseUrl = guess;
  return guess;
}

function resolveBaseUrl(): Promise<string> {
  if (activeBaseUrl) return Promise.resolve(activeBaseUrl);
  if (!resolving) resolving = pickHealthyBaseUrl();
  return resolving;
}

async function refreshBaseUrl(): Promise<string> {
  resolveGeneration++;
  activeBaseUrl = null;
  resolving = null;
  return resolveBaseUrl();
}

export const api = axios.create({
  baseURL: envBaseUrl() ?? defaultBaseUrls()[0],
  timeout: 20000,
});

// Resolve the API URL before every request (usually already cached after boot).
api.interceptors.request.use(async (config) => {
  config.baseURL = await resolveBaseUrl();
  if (residentToken) {
    config.headers.set("Authorization", `Bearer ${residentToken}`);
  } else {
    config.headers.delete("Authorization");
  }
  return config;
});

export function setResidentToken(token: string | null) {
  residentToken = token;
}

type RetryableConfig = AxiosRequestConfig & { __retried?: boolean };

// One automatic retry when a request never reached a server (backend still
// starting, or a stale URL survived a Metro restart): re-probe the candidates
// and try again. Genuine timeouts are not retried — the server was reachable,
// just slow — but every other no-response failure (wrong URL, connection
// refused, network drop) gets exactly one second chance.
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetryableConfig | undefined;
    const isTimeout = error.code === "ECONNABORTED" && /timeout of/i.test(error.message);
    if (error.response?.status === 401 &&
      ["/api/reports", "/api/members", "/api/households", "/api/uploads", "/api/notifications"].some((path) => config?.url?.startsWith(path))) {
      residentToken = null;
      DeviceEventEmitter.emit("resident-session-expired");
    }
    if (config && !config.__retried && !error.response && !isTimeout) {
      config.__retried = true;
      config.baseURL = await refreshBaseUrl();
      return api.request(config);
    }
    return Promise.reject(error);
  }
);

// Kick off URL resolution at boot so the first screen does not wait on it.
void resolveBaseUrl();

export interface MemberInfo {
  memberId: number;
  firstName: string;
  lastName: string;
  contactNumber: string | null;
}

export interface HouseholdInfo {
  householdId: number;
  address: string;
  zone: string | null;
  latitude: number;
  longitude: number;
}

export interface Session {
  accountId: number;
  role: string;
  isVerified: boolean;
  member: MemberInfo | null;
  household: HouseholdInfo | null;
  token: string;
  expiresAt: string;
}

export type DisasterType = "Fire" | "Typhoon" | "Landslide" | "Flood";

export interface CreateReportPayload {
  accountId: number;
  householdId: number;
  clientSubmissionId?: string;
  disasterType: DisasterType;
  description: string;
  latitude: number;
  longitude: number;
  photoUrl?: string | null;
}

export interface CasualtyReport extends CreateReportPayload {
  reportId: number;
  priorityTag: "Red" | "Orange" | "Green";
  status: "Submitted" | "Verified" | "Resolved" | "Rejected";
  createdAt: string;
  /** Manual damage-severity flag set by the barangay: Minor, Moderate, or Severe. */
  severity?: "Minor" | "Moderate" | "Severe" | null;
  /** Name of the responder the admin assigned to this report. */
  responderName?: string | null;
  assignedAt?: string | null;
  resolvedAt?: string | null;
  /** Who marked the report resolved: "resident" or "admin". */
  resolvedBy?: "resident" | "admin" | null;
}

export interface HouseholdMember {
  memberId: number;
  householdId: number;
  firstName: string;
  lastName: string;
  age: number | null;
  relationshipToHead: string | null;
  isSeniorCitizen: boolean;
  isPwd: boolean;
  contactNumber: string | null;
  /** True for the one member flagged as head of household (households.head_of_family_id). */
  isHead: boolean;
}

/** Server-persisted safety flag for one household member. */
export interface MemberSafeStatus {
  memberId: number;
  isSafe: boolean;
  verifiedByHead: boolean;
  verifiedAt?: string | null;
  markedAt?: string | null;
  markedBySelf: boolean;
}

/** A shelter shown on the map and in the Pre-Disaster Toolkit. */
export interface EvacuationCenter {
  centerId: number;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  capacity: number | null;
  facilityType: string;
  contactNumber: string | null;
  barangay: string | null;
  municipality: string;
  /** Meters from the reference point when the request supplied one. */
  distanceMeters: number | null;
}

export interface BroadcastFeedItem {
  broadcastId: number;
  kind: string;
  title: string;
  message: string;
  /** Purok name when the bulletin targets a single purok; null means barangay-wide. */
  zoneName?: string | null;
  zone?: BroadcastZone | null;
  createdAt: string;
  sentAt?: string | null;
}

export interface BroadcastZone {
  type: "circle" | "polygon" | "purok";
  centerLat?: number | null;
  centerLng?: number | null;
  radiusM?: number | null;
  points?: { lat: number; lng: number }[] | null;
  name?: string | null;
}

export interface MapReport {
  latitude: number;
  longitude: number;
  priorityTag: "Red" | "Orange" | "Green";
  disasterType: string | null;
}

export const authApi = {
  async register(fullName: string, mobileNumber: string, username: string, password: string): Promise<Session> {
    const { data } = await api.post<Session>("/api/auth/register", { fullName, mobileNumber, username, password });
    return data;
  },
  async login(censusId: string, password: string): Promise<Session> {
    const { data } = await api.post<Session>("/api/auth/login", { censusId, password });
    return data;
  },
  async changePassword(accountId: number, currentPassword: string, newPassword: string): Promise<void> {
    await api.post("/api/auth/change-password", { accountId, currentPassword, newPassword });
  },
};

export const notificationsApi = {
  /** Uploads this device's Expo push token for the signed-in resident. */
  async registerPushToken(pushToken: string): Promise<void> {
    await api.post("/api/notifications/register", { pushToken });
  },
};

export const reportsApi = {
  /** Active incident locations and their manually assigned priority, without reporter details. */
  async map(): Promise<MapReport[]> {
    const { data } = await api.get<MapReport[]>("/api/reports/map");
    return data;
  },
  async list(): Promise<CasualtyReport[]> {
    const { data } = await api.get<CasualtyReport[]>("/api/reports");
    return data;
  },
  async get(reportId: number): Promise<CasualtyReport> {
    const { data } = await api.get<CasualtyReport>(`/api/reports/${reportId}`);
    return data;
  },
  async create(payload: CreateReportPayload): Promise<CasualtyReport> {
    const { data } = await api.post<CasualtyReport>("/api/reports", payload);
    return data;
  },
  /** Resident-side confirmation that the issue has been handled. */
  async resolve(reportId: number): Promise<CasualtyReport> {
    const { data } = await api.post<CasualtyReport>(`/api/reports/${reportId}/resolve`);
    return data;
  },
};

export const householdsApi = {
  async list(): Promise<HouseholdInfo[]> {
    const { data } = await api.get<HouseholdInfo[]>("/api/households");
    return data;
  },
};

export const membersApi = {
  async forHousehold(householdId: number): Promise<HouseholdMember[]> {
    const { data } = await api.get<HouseholdMember[]>("/api/members", { params: { householdId } });
    return data;
  },
  /** Safe-status rows for a household (server-persisted). */
  async safeStatus(householdId: number): Promise<MemberSafeStatus[]> {
    const { data } = await api.get<MemberSafeStatus[]>("/api/members/safe-status", { params: { householdId } });
    return data;
  },
  /** The signed-in resident marks their own safe/unsafe status. */
  async setSafeStatus(memberId: number, isSafe: boolean): Promise<MemberSafeStatus> {
    const { data } = await api.post<MemberSafeStatus>(`/api/members/${memberId}/safe-status`, { isSafe });
    return data;
  },
  /** The family head verifies (or withdraws verification of) a member's safe status. */
  async verifySafeStatus(memberId: number, verified: boolean): Promise<MemberSafeStatus> {
    const { data } = await api.put<MemberSafeStatus>(`/api/members/${memberId}/safe-status/verify`, { verified });
    return data;
  },
};

export const broadcastsApi = {
  async list(limit = 20): Promise<BroadcastFeedItem[]> {
    const { data } = await api.get<BroadcastFeedItem[]>("/api/broadcasts", { params: { limit } });
    return data;
  },
};

export const evacuationCentersApi = {
  /** All active centers; supply a reference point to get distances + nearest-first ordering. */
  async list(reference?: { latitude: number; longitude: number }, limit?: number): Promise<EvacuationCenter[]> {
    const params: Record<string, number> = {};
    if (reference) {
      params.lat = reference.latitude;
      params.lng = reference.longitude;
    }
    if (limit) params.limit = limit;
    const { data } = await api.get<EvacuationCenter[]>("/api/evacuation-centers", { params });
    return data;
  },
  /** Nearest active centers from a GPS point, nearest first. */
  async nearest(latitude: number, longitude: number, limit = 10): Promise<EvacuationCenter[]> {
    const { data } = await api.get<EvacuationCenter[]>("/api/evacuation-centers/nearest", {
      params: { lat: latitude, lng: longitude, limit },
    });
    return data;
  },
};

export const uploadsApi = {
  async photo(uri: string, mimeType?: string | null, fileName?: string | null): Promise<string> {
    const hasKnownExt = /\.(jpe?g|png|webp|heic)$/i.test(fileName ?? "");
    const name = hasKnownExt ? fileName as string : "photo.jpg";
    const form = new FormData();
    form.append("file", { uri, name, type: mimeType || "image/jpeg" } as unknown as Blob);

    const { data } = await api.post<{ photoUrl: string }>("/api/uploads/photo", form, {
      headers: { "Content-Type": "multipart/form-data" },
      transformRequest: (body) => body,
    });
    return data.photoUrl;
  },
};

const GENERIC_ERROR = "Something went wrong. Please try again.";
const TECHNICAL_DETAIL = /(?:\b(?:exception|stack trace|traceback|sql|select|insert|update|delete)\b|\b(?:system|microsoft)\.[a-z0-9.]+|[a-z]:\\|https?:\/\/|localhost| at [\w.]+\()/i;

function safeErrorText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text || text.length > 400 || /<\/?[a-z][^>]*>/i.test(text) || TECHNICAL_DETAIL.test(text)) return null;
  return text;
}

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      // Avoid exposing the attempted host in messages or console output.
      console.warn("[api] server unreachable");
      return "Can't reach the server. Check that the backend is running and this device is on the same network.";
    }

    if (error.response.status === 429) return "Too many requests. Please wait a moment and try again.";
    if (error.response.status >= 500) return "A service is temporarily unavailable. Please try again later.";

    const data: unknown = error.response.data;
    const contentType = String(error.response.headers["content-type"] ?? "").toLowerCase();
    if (typeof data === "string" && contentType.startsWith("text/plain")) {
      return safeErrorText(data) ?? GENERIC_ERROR;
    }
    if (data && typeof data === "object" &&
      (contentType.includes("application/json") || contentType.includes("+json"))) {
      const body = data as { detail?: unknown; title?: unknown; errors?: Record<string, unknown> };
      const firstEntry = body.errors ? Object.values(body.errors)[0] : undefined;
      const firstValidation = Array.isArray(firstEntry) ? firstEntry[0] : firstEntry;
      return safeErrorText(body.detail) ?? safeErrorText(body.title) ??
        safeErrorText(firstValidation) ?? GENERIC_ERROR;
    }
    return GENERIC_ERROR;
  }

  if (error instanceof Error) console.warn("[api] unexpected request error", error.name);
  return GENERIC_ERROR;
}

export function isRetryableRequestError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  return status === undefined || status === 401 || status === 429 || status >= 500;
}
