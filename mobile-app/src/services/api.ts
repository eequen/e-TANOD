import axios from "axios";

export const api = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL || "http://localhost:5123",
  timeout: 20000,
});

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
}

export type DisasterType = "Fire" | "Typhoon" | "Landslide" | "Flood";

export interface CreateReportPayload {
  accountId: number;
  householdId: number;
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
};

export const reportsApi = {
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

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return "Can't reach the server. Check your connection and that the API URL is correct.";
    }

    const data: unknown = error.response.data;
    if (typeof data === "string" && data.trim()) return data;
    if (data && typeof data === "object") {
      const body = data as { detail?: string; title?: string; errors?: Record<string, string[]> };
      const firstValidation = body.errors ? Object.values(body.errors)[0]?.[0] : undefined;
      return firstValidation ?? body.detail ?? body.title ?? `Request failed (${error.response.status}).`;
    }
    return `Request failed (${error.response.status}).`;
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}
