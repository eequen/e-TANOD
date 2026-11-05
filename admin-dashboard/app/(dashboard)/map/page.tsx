"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import PageHeader from "@/components/PageHeader";
import Pill from "@/components/Pill";
import { longDate, priorityTone, statusLabel, typeIcon } from "@/lib/format";
import type { Cluster, Summary } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const LeafletClusterMap = dynamic(() => import("@/components/LeafletClusterMap"), { ssr: false });

export default function LiveMapPage() {
  const router = useRouter();
  const clusters = useApi<Cluster[]>("/api/admin/clusters?activeOnly=true", 60000);
  const summary = useApi<Summary>("/api/admin/summary", 60000);
  const [picked, setPicked] = useState<string | null>(null);
  const list = clusters.data ?? [];
  const selectedId = picked && list.some((cluster) => cluster.clusterId === picked) ? picked : list[0]?.clusterId ?? null;
  const totals = summary.data;
  const dateLine = `${longDate()}${totals?.latestAdvisory ? ` · ${totals.latestAdvisory}` : ""}`;

  return <>
    <PageHeader title="Live incident map" subtitle={dateLine} />
    <section className="shell">
      <div className="stat-row">
        <Link className="stat stat-link" href="/broadcast" title="Open broadcast advisories">{dateLine}</Link>
        <Link className="stat stat-link" href="/reports" title="Open reports and tickets">{totals ? `${totals.verified} Verified · ${totals.pending} Pending` : "Loading status…"}</Link>
        <Link className="stat stat-link" href="/clusters" title="Open incident clusters">{totals ? `${totals.activeClusters} Active clusters` : "Loading clusters…"}</Link>
      </div>
      {(clusters.error || summary.error) && <p className="error">{clusters.error || summary.error}</p>}
      <div className="map-layout">
        <div className="map-card">
          {clusters.loading ? <p className="muted pad">Loading map…</p> : <LeafletClusterMap clusters={list} selectedId={selectedId} onSelect={setPicked} />}
          <div className="legend"><Pill tone="red">Red</Pill><Pill tone="orange">Orange</Pill><Pill tone="green">Green</Pill><Pill tone="blue">Pending</Pill></div>
        </div>
        <aside className="panel">
          <h3>Active clusters</h3>
          <div className="cluster-list">
            {list.length === 0 && !clusters.loading && <p className="muted">No active clusters.</p>}
            {list.map((cluster) => <button key={cluster.clusterId} className={`cluster-card ${cluster.clusterId === selectedId ? "selected" : ""}`} onClick={() => setPicked(cluster.clusterId)}>
              <Pill tone={priorityTone(cluster.priority)}>{cluster.clusterId}</Pill>
              <span className="cluster-status">{statusLabel(cluster.status)}</span>
              <strong>{typeIcon(cluster.disasterType)} {cluster.disasterType ?? "Other"}</strong>
              <small>{cluster.zone ?? "—"} · {cluster.reportCount} {cluster.reportCount === 1 ? "report" : "reports"}</small>
            </button>)}
          </div>
          <button className="btn btn-maroon" disabled={!selectedId} onClick={() => selectedId && router.push(`/clusters/${selectedId}`)}>{selectedId ? `Open cluster ${selectedId}` : "No cluster selected"}</button>
        </aside>
      </div>
    </section>
  </>;
}
