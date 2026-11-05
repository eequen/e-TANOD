import type { SituationBrief } from "./types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5123";

const SESSION_KEY = "etanod.admin.session";
const SEARCH_KEY = "etanod.dashboard.search";

export function storeDashboardSearch(value: string) {
	try {
		window.sessionStorage.setItem(SEARCH_KEY, value);
	} catch {
		// If storage is disabled, navigate without putting sensitive search text in the URL.
	}
}

export function notifyDashboardSearch() {
	window.dispatchEvent(new Event("etanod:dashboard-search"));
}

export function consumeDashboardSearch(): string {
	try {
		const value = window.sessionStorage.getItem(SEARCH_KEY) ?? "";
		window.sessionStorage.removeItem(SEARCH_KEY);
		return value;
	} catch {
		return "";
	}
}

export type AdminSession = {
	token: string;
	expiresAt: string;
	accountId: number;
	username: string;
	displayName: string;
	position: string | null;
};

export function getSession(): AdminSession | null {
	if (typeof window === "undefined") return null;
	try {
		const raw = window.sessionStorage.getItem(SESSION_KEY);
		if (!raw) return null;
		const session = JSON.parse(raw) as AdminSession;
		const expiresAt = Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(session.expiresAt) ? session.expiresAt : `${session.expiresAt}Z`);
		return expiresAt > Date.now() ? session : null;
	} catch {
		return null;
	}
}

export function saveSession(session: AdminSession) {
	window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession() {
	window.sessionStorage.removeItem(SESSION_KEY);
	window.sessionStorage.removeItem(SEARCH_KEY);
}

export class ApiError extends Error {
	status: number;
	constructor(message: string, status: number) {
		super(message);
		this.status = status;
	}
}

async function readError(response: Response): Promise<string> {
	const text = await response.text();
	try {
		const parsed = JSON.parse(text);
		if (typeof parsed === "string") return parsed;
		if (parsed?.detail || parsed?.title) return parsed.detail || parsed.title;
	} catch {
		return text || `Request failed (${response.status})`;
	}
	return text || `Request failed (${response.status})`;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
	const session = getSession();
	const headers = new Headers(init.headers);
	if (init.body) headers.set("Content-Type", "application/json");
	if (session) headers.set("Authorization", `Bearer ${session.token}`);

	let response: Response;
	try {
		response = await fetch(`${API_URL}${path}`, { ...init, headers, cache: "no-store" });
	} catch (cause) {
		// Keep the failing URL in the developer console only — never on screen.
		console.error(`[api] request failed: ${API_URL}${path}`, cause);
		throw new ApiError("Cannot reach the reporting server. Check the connection and try again.", 0);
	}

	if (response.status === 401 && !path.includes("/auth/")) {
		clearSession();
		if (typeof window !== "undefined") window.location.href = "/login";
	}
	if (!response.ok) throw new ApiError(await readError(response), response.status);
	return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

export function photoSrc(photoUrl: string | null): string | null {
	if (!photoUrl) return null;
	if (/^https?:\/\//.test(photoUrl)) return null;
	const fileName = photoUrl.split("/").pop();
	return fileName ? `${API_URL}/api/uploads/${encodeURIComponent(fileName)}` : null;
}

export function generateSituationReport(body: { disaster: string; from: string; to: string }) {
	return api<SituationBrief>("/api/admin/situation-report", {
		method: "POST",
		body: JSON.stringify(body),
	});
}
