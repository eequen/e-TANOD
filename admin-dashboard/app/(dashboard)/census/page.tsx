"use client";
import { useState } from "react";
import PageHeader from "@/components/PageHeader";
import type { Census } from "@/lib/types";
import { useApi } from "@/lib/useApi";

export default function CensusPage() {
  const { data, error, loading } = useApi<Census>("/api/admin/census");
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const items = (data?.items ?? []).filter((household) => !needle || [household.address, household.zone, household.headName].some((value) => value?.toLowerCase().includes(needle)));
  return <><PageHeader title="Census" subtitle="Registered households and residents used to match reports" /><section className="shell">
    {error && <p className="error">{error}</p>}
    <div className="stat-row"><div className="stat">{data?.households ?? "…"} Households</div><div className="stat">{data?.residents ?? "…"} Residents</div><div className="stat">{data?.seniors ?? "…"} Seniors</div><div className="stat">{data?.pwd ?? "…"} PWD</div></div>
    <div className="toolbar"><input className="field" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Address, purok, or household head" /></div>
    <div className="table-card"><div className="table-scroll"><table><thead><tr><th>ID</th><th>Household head</th><th>Address</th><th>Purok</th><th>Residents</th><th>Seniors</th><th>PWD</th></tr></thead><tbody>
      {items.map((household) => <tr key={household.householdId}><td><strong>{household.householdId}</strong></td><td>{household.headName ?? "—"}</td><td className="muted">{household.address}</td><td>{household.zone ?? "—"}</td><td>{household.residents}</td><td>{household.seniors}</td><td>{household.pwd}</td></tr>)}
      {!loading && data && items.length === 0 && <tr><td colSpan={7} className="muted center pad">No households match.</td></tr>}
    </tbody></table></div></div>
  </section></>;
}
