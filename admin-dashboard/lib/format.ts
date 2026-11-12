import type { Tone } from "@/components/Pill";
import type { Priority, ReportStatus, Severity } from "./types";

export function parseUtc(value: string): Date {
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`);
}

export function timeAgo(value: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - parseUtc(value).getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours > 1 ? "s" : ""} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}

export function clock(value: string): string {
  return parseUtc(value).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" });
}

export function longDate(date: Date = new Date()): string {
  return date.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
}

export function isoDay(date: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const statusLabel = (status: ReportStatus) => status === "Submitted" ? "Pending" : status;
export const statusTone = (status: ReportStatus): Tone => ({ Submitted: "blue", Verified: "orange", Resolved: "green", Rejected: "gray" } as const)[status];
export const priorityTone = (priority: Priority): Tone => ({ Red: "red", Orange: "orange", Green: "green" } as const)[priority];
export const severityTone = (severity: Severity | null | undefined): Tone =>
  severity === "Severe" ? "red" : severity === "Moderate" ? "yellow" : severity === "Minor" ? "green" : "gray";

export function typeIcon(type: string | null): string {
  switch (type) {
    case "Flood": return "🌊";
    case "Fire": return "🔥";
    case "Landslide": return "⛰️";
    case "Typhoon": return "🌀";
    default: return "⚠️";
  }
}
