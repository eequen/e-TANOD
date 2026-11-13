"use client";
import { Fragment, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import ErrorBanner from "@/components/ErrorBanner";
import PageHeader from "@/components/PageHeader";
import Pill from "@/components/Pill";
import { api, consumeDashboardSearch, getSafeErrorMessage } from "@/lib/api";
import type { Census } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type MemberRow = {
  memberId: number;
  householdId: number;
  firstName: string;
  lastName: string;
  sex: string | null;
  age: number | null;
  relationshipToHead: string | null;
  isSeniorCitizen: boolean;
  isPwd: boolean;
};

type MemberState = { rows?: MemberRow[]; error?: string };

type Scope = "all" | "residents" | "seniors" | "pwd";

/** Real street or landmark text; a muted placeholder while the address is still the generated "Household N, ..." line. */
function streetOrLandmark(address: string | null | undefined) {
  return address && !/^Household \d+,/.test(address) ? address : <span className="muted">Add street or landmark</span>;
}

function CensusBody() {
  const params = useSearchParams();
  const router = useRouter();
  const { data, error, loading } = useApi<Census>("/api/admin/census");

  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Scope>("all");
  const [zone, setZone] = useState("all");
  const [openId, setOpenId] = useState<number | null>(null);
  const [memberStates, setMemberStates] = useState<Record<number, MemberState>>({});
  const loadingMembers = useRef<Set<number>>(new Set());
  const [residents, setResidents] = useState<MemberState>({});
  const residentsRequested = useRef(false);

  useEffect(() => {
    const adoptSearch = () => setQuery(consumeDashboardSearch());
    adoptSearch();
    window.addEventListener("etanod:dashboard-search", adoptSearch);
    return () => window.removeEventListener("etanod:dashboard-search", adoptSearch);
  }, []);

  useEffect(() => {
    if (!params.has("q")) return;
    const next = new URLSearchParams(params.toString());
    next.delete("q");
    const queryString = next.toString();
    router.replace(queryString ? `/census?${queryString}` : "/census", { scroll: false });
  }, [params, router]);

  // The resident directory is fetched once, the first time the Residents card is tapped.
  useEffect(() => {
    if (scope !== "residents" || residentsRequested.current) return;
    residentsRequested.current = true;
    api<MemberRow[]>("/api/members")
      .then((rows) => setResidents({ rows }))
      .catch((cause) => setResidents({ error: getSafeErrorMessage(cause) }));
  }, [scope]);

  const needle = query.trim().toLowerCase();
  const zones = useMemo(() => {
    const values = new Set<string>();
    (data?.items ?? []).forEach((household) => values.add(household.zone ?? "No purok"));
    return [...values].sort();
  }, [data]);

  const householdById = useMemo(() => {
    const map = new Map<number, Census["items"][number]>();
    (data?.items ?? []).forEach((household) => map.set(household.householdId, household));
    return map;
  }, [data]);

  const items = (data?.items ?? []).filter((household) => {
    if (needle && ![household.address, household.zone, household.headName].some((value) => value?.toLowerCase().includes(needle))) return false;
    if (scope === "seniors" && household.seniors === 0) return false;
    if (scope === "pwd" && household.pwd === 0) return false;
    if (zone !== "all" && (household.zone ?? "No purok") !== zone) return false;
    return true;
  });

  const residentRows = useMemo(() => {
    if (!residents.rows) return [];
    return residents.rows
      .filter((member) => {
        const household = householdById.get(member.householdId);
        if (zone !== "all" && (household?.zone ?? "No purok") !== zone) return false;
        if (needle && ![member.firstName, member.lastName, member.relationshipToHead, household?.address, household?.zone, household?.headName].some((value) => value?.toLowerCase().includes(needle))) return false;
        return true;
      })
      .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));
  }, [residents.rows, householdById, zone, needle]);

  async function toggleMembers(householdId: number) {
    if (openId === householdId) { setOpenId(null); return; }
    setOpenId(householdId);
    if (memberStates[householdId] || loadingMembers.current.has(householdId)) return;
    loadingMembers.current.add(householdId);
    try {
      const rows = await api<MemberRow[]>(`/api/members?householdId=${householdId}`);
      setMemberStates((current) => ({ ...current, [householdId]: { rows } }));
    } catch (cause) {
      setMemberStates((current) => ({ ...current, [householdId]: { error: getSafeErrorMessage(cause) } }));
    } finally {
      loadingMembers.current.delete(householdId);
    }
  }

  return <section className="shell">
    {error && <ErrorBanner message={error} />}
    <div className="toolbar">
      <div className="toolbar-chips">
        <button type="button" className={`stat stat-filter ${scope === "all" ? "active" : ""}`} title="Show all households" onClick={() => setScope("all")}>{data?.households ?? "…"} Households</button>
        <button type="button" className={`stat stat-filter ${scope === "residents" ? "active" : ""}`} title="Open the full resident directory — tap again to show households" aria-label={`${data?.residents ?? "…"} residents. Opens the resident directory`} onClick={() => setScope((current) => (current === "residents" ? "all" : "residents"))}>{data?.residents ?? "…"} Residents</button>
        <button type="button" className={`stat stat-filter ${scope === "seniors" ? "active" : ""}`} title="Households with senior citizens — tap again to show all" onClick={() => setScope((current) => (current === "seniors" ? "all" : "seniors"))}>{data?.seniors ?? "…"} Seniors</button>
        <button type="button" className={`stat stat-filter ${scope === "pwd" ? "active" : ""}`} title="Households with PWD members — tap again to show all" onClick={() => setScope((current) => (current === "pwd" ? "all" : "pwd"))}>{data?.pwd ?? "…"} PWD</button>
        <select className="field toolbar-select" value={zone} onChange={(event) => setZone(event.target.value)} aria-label="Filter by purok">
          <option value="all">All puroks</option>
          {zones.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>
      <input className="field toolbar-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, address, purok, or household head" />
    </div>
    {scope === "residents" ? (
      <>
      <p className="notice" role="note">Resident directory contains personal and sensitive information. Access and use it only for authorized barangay work; avoid sharing or exporting identifiable details.</p>
      <div className="table-card"><div className="table-scroll"><table><thead><tr>
        <th>Resident</th><th>Age</th><th>Sex</th><th>Relationship</th><th>Household</th><th>Street / landmark</th><th>Purok</th>
      </tr></thead><tbody>
        {!residents.rows && !residents.error && <tr><td colSpan={7} className="muted center pad">Loading residents…</td></tr>}
        {residents.error && <tr><td colSpan={7}><ErrorBanner message={residents.error} /></td></tr>}
        {residentRows.map((member) => {
          const household = householdById.get(member.householdId);
          return <tr key={member.memberId}>
            <td><span className="resident-name"><strong>{member.firstName} {member.lastName}</strong>{member.isSeniorCitizen && <Pill tone="yellow">Senior</Pill>}{member.isPwd && <Pill tone="blue">PWD</Pill>}</span></td>
            <td>{member.age ?? "—"}</td>
            <td>{member.sex ?? "—"}</td>
            <td>{member.relationshipToHead ?? "Member"}</td>
            <td><strong>{member.householdId}</strong> {household?.headName ?? "—"}</td>
            <td>{household ? streetOrLandmark(household.address) : "—"}</td>
            <td>{household?.zone ?? "—"}</td>
          </tr>;
        })}
        {residents.rows && residentRows.length === 0 && <tr><td colSpan={7} className="muted center pad">No residents match.</td></tr>}
      </tbody></table></div></div>
      </>
    ) : (
      <div className="table-card"><div className="table-scroll"><table><thead><tr><th>ID</th><th>Household head</th><th>Street / landmark</th><th>Purok</th><th>Residents</th><th>Seniors</th><th>PWD</th><th /></tr></thead><tbody>
        {items.map((household) => <Fragment key={household.householdId}>
          <tr className="row-link" onClick={() => void toggleMembers(household.householdId)} title="Show household members">
            <td>{household.householdId}</td><td><strong>{household.headName ?? "—"}</strong></td><td>{streetOrLandmark(household.address)}</td><td>{household.zone ?? "—"}</td><td>{household.residents}</td><td>{household.seniors}</td><td>{household.pwd}</td>
            <td className="row-caret"><button type="button" className="expand-btn" aria-expanded={openId === household.householdId} aria-label={`${openId === household.householdId ? "Hide" : "Show"} members of household ${household.householdId}`} onClick={(event) => { event.stopPropagation(); void toggleMembers(household.householdId); }}>{openId === household.householdId ? "▾" : "▸"}</button></td>
          </tr>
          {openId === household.householdId && <tr className="row-detail"><td colSpan={8}>
            {!memberStates[household.householdId] && <span className="muted">Loading members…</span>}
            {memberStates[household.householdId]?.error && <ErrorBanner message={memberStates[household.householdId].error ?? "Something went wrong. Please try again."} />}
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
    )}
  </section>;
}

export default function CensusPage() {
  return <><PageHeader title="Census" subtitle="Households and residents used to match reports" /><Suspense fallback={<section className="shell"><p className="muted">Loading census…</p></section>}><CensusBody /></Suspense></>;
}
