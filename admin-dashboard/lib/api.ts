import type { BroadcastDraft, SituationBrief } from "./types";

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

const GENERIC_ERROR = "Something went wrong. Please try again.";
const TECHNICAL_DETAIL = /(?:\b(?:exception|stack trace|traceback|sql|select|insert|update|delete)\b|\b(?:system|microsoft)\.[a-z0-9.]+|[a-z]:\\|https?:\/\/|localhost| at [\w.]+\()/i;

function safeErrorText(value: unknown): string | null {
	if (typeof value !== "string") return null;
	const text = value.trim();
	if (!text || text.length > 400 || /<\/?[a-z][^>]*>/i.test(text) || TECHNICAL_DETAIL.test(text)) return null;
	return text;
}

export function getSafeErrorMessage(cause: unknown): string {
	return cause instanceof ApiError ? cause.message : GENERIC_ERROR;
}

async function readError(response: Response): Promise<string> {
	if (response.status === 429) return "Too many requests. Please wait a moment and try again.";
	if (response.status >= 500) return "A service is temporarily unavailable. Please try again later.";

	const text = await response.text();
	const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
	if (contentType.includes("application/json") || contentType.includes("+json")) {
		try {
			const parsed: unknown = JSON.parse(text);
			if (typeof parsed === "string") return safeErrorText(parsed) ?? GENERIC_ERROR;
			if (parsed && typeof parsed === "object") {
				const body = parsed as { detail?: unknown; title?: unknown; errors?: Record<string, unknown> };
				const firstValidation = body.errors ? Object.values(body.errors)[0] : undefined;
				const validationMessage = Array.isArray(firstValidation) ? firstValidation[0] : firstValidation;
				return safeErrorText(body.detail) ?? safeErrorText(body.title) ??
					safeErrorText(validationMessage) ?? GENERIC_ERROR;
			}
		} catch {
			return GENERIC_ERROR;
		}
	}

	if (contentType.startsWith("text/plain")) return safeErrorText(text) ?? GENERIC_ERROR;
	return GENERIC_ERROR;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
	const session = getSession();
	const headers = new Headers(init.headers);
	if (init.body) headers.set("Content-Type", "application/json");
	if (session) headers.set("Authorization", `Bearer ${session.token}`);

	let response: Response;
	try {
		response = await fetch(`${API_URL}${path}`, { ...init, headers, cache: "no-store" });
	} catch {
		console.error("[api] request failed");
		throw new ApiError("Cannot reach the reporting server. Check the connection and try again.", 0);
	}

	if (response.status === 401 && !path.includes("/auth/")) {
		clearSession();
		if (typeof window !== "undefined") window.location.href = "/login";
	}
	if (!response.ok) {
		console.warn("[api] request failed");
		throw new ApiError(await readError(response), response.status);
	}
	if (response.status === 204) return undefined as T;
	try {
		return (await response.json()) as T;
	} catch {
		console.error("[api] response could not be read");
		throw new ApiError(GENERIC_ERROR, response.status);
	}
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

export function generateBroadcastDraft(body: { kind: string; zone: unknown }) {
	return api<BroadcastDraft>("/api/admin/broadcasts/draft", {
		method: "POST",
		body: JSON.stringify(body),
	});
}
