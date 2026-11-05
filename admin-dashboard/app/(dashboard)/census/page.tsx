"use client";
import { Fragment, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import Pill from "@/components/Pill";
import { api } from "@/lib/api";
import type { Census } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type MemberRow = {
  memberId: number;
  firstName: string;
  lastName: string;
  sex: string | null;
  age: number | null;
  relationshipToHead: string | null;
  isSeniorCitizen: boolean;
  isPwd: boolean;
};

type MemberState = { rows?: MemberRow[]; error?: string };

const SCOPES: { key: "all" | "seniors" | "pwd"; label: string }[] = [
  { key: "all", label: "All households" },
  { key: "seniors", label: "With seniors" },
  { key: "pwd", label: "With PWD" },
];

function CensusBody() {
  const params = useSearchParams();
  const router = useRouter();
  const { data, error, loading } = useApi<Census>("/api/admin/census");

  const [query, setQuery] = useState(params.get("q") ?? "");
  const writtenQ = useRef(params.get("q") ?? "");
  const [scope, setScope] = useState<"all" | "seniors" | "pwd">("all");
  const [zone, setZone] = useState("all");
  const [openId, setOpenId] = useState<number | null>(null);
  const [memberStates, setMemberStates] = useState<Record<number, MemberState>>({});
  const loadingMembers = useRef<Set<number>>(new Set());

  // Adopt search changes arriving from the header search or a hand-typed URL.
  useEffect(() => {
    const urlQ = params.get("q") ?? "";
    if (urlQ !== writtenQ.current) {
      writtenQ.current = urlQ;
      setQuery(urlQ);
    }
  }, [params]);

  // Keep the address bar in step with what is being filtered.
  useEffect(() => {
    if (query === writtenQ.current) return;
    const timer = setTimeout(() => {
      writtenQ.current = query;
      const next = new URLSearchParams(params.toString());
      if (query.trim()) next.set("q", query.trim()); else next.delete("q");
      const qs = next.toString();
      router.replace(qs ? `/census?${qs}` : "/census", { scroll: false });
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, params]);

  const needle = query.trim().toLowerCase();
  const zones = useMemo(() => {
    const values = new Set<string>();
    (data?.items ?? []).forEach((household) => values.add(household.zone ?? "No purok"));
    return [...values].sort();
  }, [data]);

  const items = (data?.items ?? []).filter((household) => {
    if (needle && ![household.address, household.zone, household.headName].some((value) => value?.toLowerCase().includes(needle))) return false;
    if (scope === "seniors" && household.seniors === 0) return false;
    if (scope === "pwd" && household.pwd === 0) return false;
    if (zone !== "all" && (household.zone ?? "No purok") !== zone) return false;
    return true;
  });

  async function toggleMembers(householdId: number) {
    if (openId === householdId) { setOpenId(null); return; }
    setOpenId(householdId);
    if (memberStates[householdId] || loadingMembers.current.has(householdId)) return;
    loadingMembers.current.add(householdId);
    try {
      const rows = await api<MemberRow[]>(`/api/members?householdId=${householdId}`);
      setMemberStates((current) => ({ ...current, [householdId]: { rows } }));
    } catch (cause) {
      setMemberStates((current) => ({ ...current, [householdId]: { error: cause instanceof Error ? cause.message : "Could not load members." } }));
    } finally {
      loadingMembers.current.delete(householdId);
    }
  }

  return <section className="shell">
    {error && <p className="error">{error}</p>}
    <div className="stat-row">
      <button type="button" className={`stat stat-filter ${scope === "all" ? "active" : ""}`} title="Show all households" onClick={() => setScope("all")}>{data?.households ?? "…"} Households</button>
      <button type="button" className="stat stat-filter" title="Clear every filter and show the full census" onClick={() => { setScope("all"); setZone("all"); setQuery(""); }}>{data?.residents ?? "…"} Residents</button>
      <button type="button" className={`stat stat-filter ${scope === "seniors" ? "active" : ""}`} title="Households with senior citizens" onClick={() => setScope("seniors")}>{data?.seniors ?? "…"} Seniors</button>
      <button type="button" className={`stat stat-filter ${scope === "pwd" ? "active" : ""}`} title="Households with PWD members" onClick={() => setScope("pwd")}>{data?.pwd ?? "…"} PWD</button>
    </div>
    <div className="toolbar toolbar-split">
      <div className="toolbar-chips">
        {SCOPES.map((item) => <button key={item.key} className={`tab ${scope === item.key ? "active" : ""}`} onClick={() => setScope(item.key)}>{item.label}</button>)}
        <select className="field toolbar-select" value={zone} onChange={(event) => setZone(event.target.value)} aria-label="Filter by purok">
          <option value="all">All puroks</option>
          {zones.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>
      <input className="field toolbar-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Address, purok, or household head" />
    </div>
    <div className="table-card"><div className="table-scroll"><table><thead><tr><th>ID</th><th>Household head</th><th>Address</th><th>Purok</th><th>Residents</th><th>Seniors</th><th>PWD</th><th /></tr></thead><tbody>
      {items.map((household) => <Fragment key={household.householdId}>
        <tr className="row-link" onClick={() => void toggleMembers(household.householdId)} title="Show household members">
          <td><strong>{household.householdId}</strong></td><td>{household.headName ?? "—"}</td><td className="muted">{household.address}</td><td>{household.zone ?? "—"}</td><td>{household.residents}</td><td>{household.seniors}</td><td>{household.pwd}</td>
          <td className="muted row-caret">{openId === household.householdId ? "▾" : "▸"}</td>
        </tr>
        {openId === household.householdId && <tr className="row-detail"><td colSpan={8}>
          {!memberStates[household.householdId] && <span className="muted">Loading members…</span>}
          {memberStates[household.householdId]?.error && <span className="error">{memberStates[household.householdId].error}</span>}
          {memberStates[household.householdId]?.rows && (memberStates[household.householdId].rows!.length === 0
            ? <span className="muted">No member records for this household.</span>
            : <ul className="member-list">{memberStates[household.householdId].rows!.map((member) => <li key={member.memberId}>
                <strong>{member.firstName} {member.lastName}</strong>
                <small className="muted">{member.relationshipToHead ?? "Member"}{member.age != null ? ` · ${member.age} yrs` : ""}{member.sex ? ` · ${member.sex}` : ""}</small>
                {member.isSeniorCitizen && <Pill tone="yellow">Senior</Pill>}
                {member.isPwd && <Pill tone="blue">PWD</Pill>}
              </li>)}</ul>)}
        </td></tr>}
      </Fragment>)}
      {!loading && data && items.length === 0 && <tr><td colSpan={8} className="muted center pad">No households match.</td></tr>}
    </tbody></table></div></div>
  </section>;
}

export default function CensusPage() {
  return <><PageHeader title="Census" subtitle="Registered households and residents used to match reports" /><Suspense fallback={<section className="shell"><p className="muted">Loading census…</p></section>}><CensusBody /></Suspense></>;
}
