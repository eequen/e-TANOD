"use client";
import { useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, notifyDashboardSearch, storeDashboardSearch } from "@/lib/api";
import type { AdminReport, Census, Cluster } from "@/lib/types";

type SearchIndex = { reports: AdminReport[]; clusters: Cluster[]; households: Census["items"] };

export default function PageHeader({ title, subtitle, badge, actions }: { title: string; subtitle?: string; badge?: ReactNode; actions?: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const loading = useRef(false);
  const needle = query.trim().toLowerCase();

  // The three lists are fetched once, on first focus, to keep page loads light.
  async function loadIndex() {
    if (loading.current || index) return;
    loading.current = true;
    try {
      const [reports, clusters, census] = await Promise.all([
        api<AdminReport[]>("/api/admin/reports"),
        api<Cluster[]>("/api/admin/clusters"),
        api<Census>("/api/admin/census"),
      ]);
      setIndex({ reports, clusters, households: census.items });
    } catch (cause) {
      console.error("[search] could not build the search index", cause);
      loading.current = false;
    }
  }

  const ready = needle.length >= 2 && index !== null;
  const hits = {
    reports: ready ? index!.reports.filter((report) =>
      [report.ticket, report.disasterType, report.reporterName, report.zone, report.address, report.clusterId, report.description].some((value) => value?.toLowerCase().includes(needle))
    ).slice(0, 5) : [],
    clusters: ready ? index!.clusters.filter((cluster) =>
      [cluster.clusterId, cluster.zone, cluster.address, cluster.disasterType].some((value) => value?.toLowerCase().includes(needle))
    ).slice(0, 4) : [],
    households: ready ? index!.households.filter((household) =>
      [household.headName, household.address, household.zone].some((value) => value?.toLowerCase().includes(needle))
    ).slice(0, 4) : [],
  };
  const totalHits = hits.reports.length + hits.clusters.length + hits.households.length;

  function go(path: string) {
    setQuery("");
    setOpen(false);
    router.push(path);
  }

  function searchReports(value: string) {
    const term = value.trim();
    storeDashboardSearch(term);
    if (pathname === "/reports") notifyDashboardSearch();
    setOpen(false);
    router.push("/reports");
  }

  return (
    <header className="page-header">
      <div className="page-title"><div className="title-row"><h1>{title}</h1>{badge}</div>{subtitle && <p>{subtitle}</p>}</div>
      <form className="search" onSubmit={(event) => { event.preventDefault(); searchReports(query); }}>
        <input
          value={query}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
          onFocus={() => { setOpen(true); void loadIndex(); }}
          onBlur={() => window.setTimeout(() => setOpen(false), 140)}
          placeholder="Search reports, residents, clusters..."
          aria-label="Search reports, residents, and clusters"
        />
        {open && needle.length >= 2 && (
          <div className="search-pop" onMouseDown={(event) => event.preventDefault()}>
            {index === null && <div className="search-empty">Loading suggestions…</div>}
            {ready && totalHits === 0 && <div className="search-empty">No matches for “{query.trim()}”.</div>}
            {hits.reports.length > 0 && <div className="search-group">Reports</div>}
            {hits.reports.map((report) => (
              <button type="button" key={`report-${report.reportId}`} className="search-hit" onClick={() => go(report.clusterId ? `/clusters/${report.clusterId}` : "/reports")}>
                <strong>{report.ticket}</strong> · {report.reporterName}
                <small>{report.disasterType ?? "Incident"} · {report.zone ?? report.address ?? "—"}</small>
              </button>
            ))}
            {hits.clusters.length > 0 && <div className="search-group">Incident clusters</div>}
            {hits.clusters.map((cluster) => (
              <button type="button" key={`cluster-${cluster.clusterId}`} className="search-hit" onClick={() => go(`/clusters/${cluster.clusterId}`)}>
                <strong>{cluster.clusterId}</strong> · {cluster.disasterType ?? "Other"}
                <small>{cluster.zone ?? cluster.address ?? "—"} · {cluster.reportCount} report(s)</small>
              </button>
            ))}
            {hits.households.length > 0 && <div className="search-group">Residents & households</div>}
            {hits.households.map((household) => (
              <button type="button" key={`household-${household.householdId}`} className="search-hit" onClick={() => { storeDashboardSearch(household.headName ?? household.address); if (pathname === "/census") notifyDashboardSearch(); go("/census"); }}>
                <strong>{household.headName ?? "Household"}</strong>
                <small>{household.address} · {household.residents} resident(s)</small>
              </button>
            ))}
            {ready && totalHits > 0 && <button type="submit" className="search-all">See all report matches →</button>}
          </div>
        )}
      </form>
      {actions && <div className="header-actions">{actions}</div>}
    </header>
  );
}
