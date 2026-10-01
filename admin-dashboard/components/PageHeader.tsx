"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/AuthGate";
import { clearSession } from "@/lib/api";

export default function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const router = useRouter();
  const session = useSession();
  const [query, setQuery] = useState("");
  const initials = session.displayName.split(/\s+/).map((word) => word[0]).join("").slice(0, 2).toUpperCase();

  return (
    <header className="page-header">
      <div className="page-title"><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
      <form className="search" onSubmit={(event) => { event.preventDefault(); router.push(`/reports?q=${encodeURIComponent(query.trim())}`); }}>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search reports, residents, clusters..." aria-label="Search reports" />
      </form>
      <div className="user-chip">
        <span className="avatar">{initials || "?"}</span>
        <div className="user-meta"><strong>{session.displayName}</strong><small>{session.position ?? "Barangay Official"}</small></div>
        <button className="link-btn" onClick={() => { clearSession(); router.replace("/login"); }}>Sign out</button>
      </div>
    </header>
  );
}
