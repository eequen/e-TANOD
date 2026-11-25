"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import ErrorBanner from "@/components/ErrorBanner";
import DisasterIcon from "@/components/DisasterIcon";
import PageHeader from "@/components/PageHeader";
import Pill from "@/components/Pill";
import { longDate, priorityTone, statusLabel, statusTone } from "@/lib/format";
import type { Cluster, ReportStatus, Summary } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const LeafletClusterMap = dynamic(() => import("@/components/LeafletClusterMap"), { ssr: false });

const STATUS_RANK: Record<ReportStatus, number> = { Submitted: 0, Verified: 1, Resolved: 2, Rejected: 3 };

type LegendKey = "red" | "orange" | "green" | "pending";

const LEGEND: { key: LegendKey; label: string; tone: "red" | "orange" | "green" | "blue" }[] = [
  { key: "red", label: "Red", tone: "red" },
  { key: "orange", label: "Orange", tone: "orange" },
  { key: "green", label: "Green", tone: "green" },
  { key: "pending", label: "Pending", tone: "blue" },
];

export default function LiveMapPage() {
  const router = useRouter();
  const clusters = useApi<Cluster[]>("/api/admin/clusters?activeOnly=true", 60000);
  const summary = useApi<Summary>("/api/admin/summary", 60000);
  const [picked, setPicked] = useState<string | null>(null);
  const [legend, setLegend] = useState<LegendKey | null>(null);
  // Spec: needs-action clusters first; pending before verified, newest first inside each status.
  const list = [...(clusters.data ?? [])].sort((a, b) =>
    STATUS_RANK[a.status] - STATUS_RANK[b.status] || b.latestReportedAt.localeCompare(a.latestReportedAt)
  );
  // The legend doubles as a filter: tap a pill to show only matching clusters.
  const visible = list.filter((cluster) =>
    legend === null || (legend === "pending" ? cluster.status === "Submitted" : priorityTone(cluster.priority) === legend)
  );
  const selectedId = picked && visible.some((cluster) => cluster.clusterId === picked) ? picked : visible[0]?.clusterId ?? null;
  const totals = summary.data;
  const dateLine = `${longDate()}${totals?.latestAdvisory ? ` · ${totals.latestAdvisory}` : ""}`;

  return <>
    <PageHeader title="Live incident map" subtitle={dateLine} />
    <section className="shell">
      {(clusters.error || summary.error) && <ErrorBanner message={clusters.error || summary.error || "Something went wrong. Please try again."} />}
      <div className="map-layout">
        <div className="map-card">
          {clusters.loading ? <p className="muted pad">Loading map…</p> : <LeafletClusterMap clusters={visible} selectedId={selectedId} onSelect={setPicked} />}
          <div className="stat-row map-stats">
            <Link className="stat stat-link stat-strong" href="/reports" title="Open reports and tickets">{totals ? `${totals.verified} Verified · ${totals.pending} Pending` : "Loading status…"}</Link>
            <Link className="stat stat-link" href="/clusters" title="Open incident clusters">{totals ? `${totals.activeClusters} active clusters` : "Loading clusters…"}</Link>
          </div>
          <div className={`legend${legend ? " filtered" : ""}`}>
            {LEGEND.map(({ key, label, tone }) => (
              <button
                key={key}
                type="button"
                className={`pill pill-${tone} legend-pill${legend === key ? " on" : ""}`}
                aria-pressed={legend === key}
                title={legend === key ? "Clear this filter" : `Show only ${label} clusters`}
                onClick={() => setLegend((current) => (current === key ? null : key))}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <aside className="panel">
          <h3>Active clusters · needs action first</h3>
          <div className="cluster-list">
            {visible.length === 0 && !clusters.loading && <p className="muted">{legend ? "No clusters match this filter." : "No active clusters."}</p>}
            {visible.map((cluster) => <button key={cluster.clusterId} className={`cluster-card ${cluster.clusterId === selectedId ? "selected" : ""}`} onClick={() => setPicked(cluster.clusterId)}>
              <Pill tone={priorityTone(cluster.priority)}>{cluster.clusterId}</Pill>
              <strong><DisasterIcon type={cluster.disasterType} /> {cluster.disasterType ?? "Other"}</strong>
              <Pill tone={statusTone(cluster.status)}>{statusLabel(cluster.status)}</Pill>
              <small>{cluster.zone ?? "—"} · {cluster.reportCount} {cluster.reportCount === 1 ? "report" : "reports"}</small>
            </button>)}
          </div>
          <button className="btn btn-maroon" disabled={!selectedId} onClick={() => selectedId && router.push(`/clusters/${selectedId}`)}>{selectedId ? `Open cluster ${selectedId}` : "No cluster selected"}</button>
        </aside>
      </div>
    </section>
  </>;
}
