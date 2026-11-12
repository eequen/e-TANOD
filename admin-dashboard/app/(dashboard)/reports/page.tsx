"use client";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import Pill from "@/components/Pill";
import { priorityTone, severityTone, statusLabel, statusTone, timeAgo, typeIcon } from "@/lib/format";
import { consumeDashboardSearch } from "@/lib/api";
import type { AdminReport, ReportStatus } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const PAGE_SIZE = 10;
const TABS: { key: "All" | ReportStatus; label: string }[] = [
  { key: "All", label: "All" }, { key: "Submitted", label: "Pending" }, { key: "Verified", label: "Verified" },
  { key: "Resolved", label: "Resolved" }, { key: "Rejected", label: "Rejected" },
];

function ReportsTable() {
  const params = useSearchParams();
  const router = useRouter();
  const { data, error, loading } = useApi<AdminReport[]>("/api/admin/reports", 60000);

  // Tabs and page can be bookmarked; search text can contain identifying data and stays in memory.
  const rawStatus = params.get("status");
  const tab: "All" | ReportStatus = TABS.some((item) => item.key === (rawStatus ?? "All"))
    ? ((rawStatus ?? "All") as "All" | ReportStatus)
    : "All";
  const urlPage = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);

  const [query, setQuery] = useState("");

  const replaceParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch).forEach(([key, value]) => {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    });
    const qs = next.toString();
    router.replace(qs ? `/reports?${qs}` : "/reports", { scroll: false });
  };

  useEffect(() => {
    setQuery(consumeDashboardSearch());
    if (params.has("q")) replaceParams({ q: null, page: null });
    const adoptSearch = () => {
      setQuery(consumeDashboardSearch());
      replaceParams({ page: null });
    };
    window.addEventListener("etanod:dashboard-search", adoptSearch);
    return () => window.removeEventListener("etanod:dashboard-search", adoptSearch);
    // Consume a one-time in-tab handoff; do not keep search terms in browser history.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reports = data ?? [];
  const counts = useMemo(() => {
    const result: Record<string, number> = { All: reports.length };
    reports.forEach((report) => { result[report.status] = (result[report.status] ?? 0) + 1; });
    return result;
  }, [reports]);
  const filtered = reports.filter((report) => {
    if (tab !== "All" && report.status !== tab) return false;
    const needle = query.trim().toLowerCase();
    return !needle || [report.ticket, report.disasterType, report.reporterName, report.zone, report.address, report.clusterId, report.description, report.severity, report.responderName].some((value) => value?.toLowerCase().includes(needle));
  });
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = urlPage;

  // Keep the address bar honest when it points past the last page.
  useEffect(() => {
    if (loading || !data || urlPage <= pages) return;
    replaceParams({ page: pages <= 1 ? null : String(pages) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, data, urlPage, pages, params]);

  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return <section className="shell">
    <div className="toolbar">
      <input className="field" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ticket ID, type, resident, purok, or description" />
      {TABS.map((item) => <button key={item.key} className={`tab ${tab === item.key ? "active" : ""}`} onClick={() => replaceParams({ status: item.key === "All" ? null : item.key, page: null })}>{item.label}{item.key !== "All" ? ` ${counts[item.key] ?? 0}` : ""}</button>)}
    </div>
    {error && <p className="error">{error}</p>}
    <div className="table-card"><div className="table-scroll"><table>
      <thead><tr><th>Ticket</th><th>Cluster</th><th>Type</th><th>Priority</th><th title="Manual damage assessment by the barangay">Severity</th><th>Reporter</th><th>Location</th><th>Time</th><th>Status</th><th /></tr></thead>
      <tbody>
        {rows.map((report) => <tr
          key={report.reportId}
          className={`${report.priority === "Red" && report.status === "Submitted" ? "row-alert " : ""}row-link`}
          onClick={() => { if (report.clusterId) router.push(`/clusters/${report.clusterId}`); }}
          title="Open this report's cluster"
        >
          <td><strong>{report.ticket}</strong></td><td className="muted">{report.clusterId}</td><td>{typeIcon(report.disasterType)} {report.disasterType ?? "Other"}</td>
          <td><Pill tone={priorityTone(report.priority)}>{report.priority}</Pill></td>
          <td>{report.severity ? <Pill tone={severityTone(report.severity)}>{report.severity}</Pill> : <span className="muted">—</span>}</td>
          <td>{report.reporterName}</td><td className="muted">{report.zone ?? report.address ?? "—"}</td>
          <td className="muted">{timeAgo(report.createdAt)}</td><td><Pill tone={statusTone(report.status)}>{statusLabel(report.status)}</Pill></td>
          <td><Link className="review" href={`/clusters/${report.clusterId}`} onClick={(event) => event.stopPropagation()}>Review</Link></td>
        </tr>)}
        {!loading && rows.length === 0 && <tr><td colSpan={10} className="muted center pad">No reports match.</td></tr>}
      </tbody>
    </table></div><div className="table-foot">
      <span className="muted">{filtered.length === 0 ? "Showing 0 reports" : rows.length === 0 ? `Page ${page} has no reports` : `Showing ${(page - 1) * PAGE_SIZE + 1}–${(page - 1) * PAGE_SIZE + rows.length} of ${filtered.length} reports`}</span>
      <span className="pager"><button disabled={page <= 1} onClick={() => replaceParams({ page: page - 1 <= 1 ? null : String(page - 1) })} aria-label="Previous page">‹</button><span>{page} / {pages}</span><button disabled={page >= pages} onClick={() => replaceParams({ page: String(page + 1) })} aria-label="Next page">›</button></span>
    </div></div>
  </section>;
}

export default function ReportsPage() {
  return <><PageHeader title="Reports & tickets" subtitle="Review resident incident submissions" /><Suspense fallback={<section className="shell"><p className="muted">Loading reports…</p></section>}><ReportsTable /></Suspense></>;
}
