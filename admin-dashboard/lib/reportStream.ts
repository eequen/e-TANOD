"use client";
import { useEffect, useRef } from "react";
import { API_URL, clearSession, getSession } from "./api";
import type { ReportArrival } from "./types";

const MIN_RETRY_MS = 3_000;
const MAX_RETRY_MS = 30_000;
const RATE_LIMIT_RETRY_MS = 60_000;
const SEEN_LIMIT = 200;

/**
 * Keeps one SSE connection open to GET /api/admin/reports/stream and invokes
 * `onReport` for every newly submitted report.
 *
 * The stream is read with fetch + ReadableStream instead of EventSource because
 * EventSource cannot send the admin Authorization header. Reconnects use
 * exponential backoff (3s → 30s, one minute after a 429) and a `seen` set keeps
 * a replayed frame from firing twice.
 */
export function useReportStream(onReport: (report: ReportArrival) => void) {
  const handler = useRef(onReport);
  handler.current = onReport;

  useEffect(() => {
    let cancelled = false;
    let attempt = 0;
    let controller: AbortController | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const seen = new Set<number>();

    function deliver(frame: string) {
      let event = "message";
      const data: string[] = [];
      for (const line of frame.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data.push(line.slice(5).trim());
        // ":" comments and "retry:" lines are ignorable keep-alive hints.
      }
      if (event !== "report" || data.length === 0) return;
      let arrival: ReportArrival;
      try {
        arrival = JSON.parse(data.join("\n")) as ReportArrival;
      } catch {
        return;
      }
      if (typeof arrival.reportId !== "number" || seen.has(arrival.reportId)) return;
      seen.add(arrival.reportId);
      if (seen.size > SEEN_LIMIT) seen.delete(seen.values().next().value as number);
      handler.current(arrival);
    }

    async function connect() {
      while (!cancelled) {
        const session = getSession();
        if (!session) return; // signed out — AuthGate owns the redirect
        controller = new AbortController();
        let rateLimited = false;
        try {
          const response = await fetch(`${API_URL}/api/admin/reports/stream`, {
            headers: { Authorization: `Bearer ${session.token}`, Accept: "text/event-stream" },
            cache: "no-store",
            signal: controller.signal,
          });

          if (response.status === 401) {
            clearSession();
            if (typeof window !== "undefined") window.location.href = "/login";
            return;
          }
          if (response.status === 429) rateLimited = true; // 120/min budget spent
          if (!response.ok || !response.body) throw new Error(`stream ${response.status}`);

          attempt = 0; // a healthy stream resets the backoff
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          while (!cancelled) {
            const { value, done } = await reader.read();
            if (done) break; // server closed — reconnect below
            buffer += decoder.decode(value, { stream: true });
            const frames = buffer.split("\n\n");
            buffer = frames.pop() ?? "";
            for (const frame of frames) deliver(frame);
          }
        } catch {
          // Network error or dropped connection — fall through to backoff.
        } finally {
          controller = null;
        }
        if (cancelled) return;

        const delay = rateLimited
          ? RATE_LIMIT_RETRY_MS
          : Math.min(MAX_RETRY_MS, MIN_RETRY_MS * 2 ** Math.min(attempt, 5));
        attempt += 1;
        await new Promise<void>((resolve) => {
          retryTimer = setTimeout(resolve, delay);
        });
      }
    }

    void connect();
    return () => {
      cancelled = true;
      controller?.abort();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, []);
}
