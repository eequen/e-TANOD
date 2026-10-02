"use client";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import Pill from "@/components/Pill";
import { priorityTone, statusLabel, statusTone, timeAgo, typeIcon } from "@/lib/format";
import type { AdminReport, ReportStatus } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const PAGE_SIZE = 10;
const TABS: { key: "All" | ReportStatus; label: string }[] = [
  { key: "All", label: "All" }, { key: "Submitted", label: "Pending" }, { key: "Verified", label: "Verified" },
  { key: "Resolved", label: "Resolved" }, { key: "Rejected", label: "Rejected" },
];

function ReportsTable() {
  const params = useSearchParams();
  const { data, error, loading } = useApi<AdminReport[]>("/api/admin/reports", 60000);
  const [tab, setTab] = useState<"All" | ReportStatus>("All");
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [page, setPage] = useState(1);
  useEffect(() => setQuery(params.get("q") ?? ""), [params]);
  useEffect(() => setPage(1), [tab, query]);

  const reports = data ?? [];
  const counts = useMemo(() => {
    const result: Record<string, number> = { All: reports.length };
    reports.forEach((report) => { result[report.status] = (result[report.status] ?? 0) + 1; });
    return result;
  }, [reports]);
  const filtered = reports.filter((report) => {
    if (tab !== "All" && report.status !== tab) return false;
    const needle = query.trim().toLowerCase();
    return !needle || [report.ticket, report.reporterName, report.zone, report.address, report.clusterId, report.description].some((value) => value?.toLowerCase().includes(needle));
  });
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return <section className="shell">
    <div className="toolbar">
      <input className="field" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ticket ID, resident, purok, or description" />
      {TABS.map((item) => <button key={item.key} className={`tab ${tab === item.key ? "active" : ""}`} onClick={() => setTab(item.key)}>{item.label}{item.key !== "All" ? ` ${counts[item.key] ?? 0}` : ""}</button>)}
    </div>
    {error && <p className="error">{error}</p>}
    <div className="table-card"><div className="table-scroll"><table>
      <thead><tr><th>Ticket</th><th>Cluster</th><th>Type</th><th>Priority</th><th>Reporter</th><th>Location</th><th>Time</th><th>Status</th><th /></tr></thead>
      <tbody>
        {rows.map((report) => <tr key={report.reportId} className={report.priority === "Red" && report.status === "Submitted" ? "row-alert" : ""}>
          <td><strong>{report.ticket}</strong></td><td className="muted">{report.clusterId}</td><td>{typeIcon(report.disasterType)} {report.disasterType ?? "Other"}</td>
          <td><Pill tone={priorityTone(report.priority)}>{report.priority}</Pill></td><td>{report.reporterName}</td><td className="muted">{report.zone ?? report.address ?? "—"}</td>
          <td className="muted">{timeAgo(report.createdAt)}</td><td><Pill tone={statusTone(report.status)}>{statusLabel(report.status)}</Pill></td>
          <td><Link className="review" href={`/clusters/${report.clusterId}`}>Review</Link></td>
        </tr>)}
        {!loading && rows.length === 0 && <tr><td colSpan={9} className="muted center pad">No reports match.</td></tr>}
      </tbody>
    </table></div><div className="table-foot">
      <span className="muted">{filtered.length === 0 ? "Showing 0 reports" : `Showing ${(page - 1) * PAGE_SIZE + 1}–${(page - 1) * PAGE_SIZE + rows.length} of ${filtered.length} reports`}</span>
      <span className="pager"><button disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page">‹</button><span>{page} / {pages}</span><button disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Next page">›</button></span>
    </div></div>
  </section>;
}

export default function ReportsPage() {
  return <><PageHeader title="Reports & tickets" subtitle="Review resident incident submissions" /><Suspense fallback={<section className="shell"><p className="muted">Loading reports…</p></section>}><ReportsTable /></Suspense></>;
}
