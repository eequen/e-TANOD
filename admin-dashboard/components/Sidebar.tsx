"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Activity, ChevronsLeft, ChevronsRight, FileText, Map, Megaphone, Network, UsersRound } from "lucide-react";
import Logo from "./Logo";
import { BARANGAY } from "@/lib/config";
import { useSession } from "./AuthGate";
import { useNotifications } from "./ReportNotifications";
import { clearSession } from "@/lib/api";

const NAV = [
  { href: "/map", label: "Live Map", icon: Map },
  { href: "/reports", label: "Reports & Tickets", icon: FileText },
  { href: "/clusters", label: "Incident Clusters", icon: Network },
  { href: "/broadcast", label: "Broadcast", icon: Megaphone },
  { href: "/official-reports", label: "Official Reports", icon: Activity },
  { href: "/census", label: "Census", icon: UsersRound },
];

const COLLAPSED_KEY = "etanod.sidebar.collapsed";

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const session = useSession();
  const { unread } = useNotifications();
  const [collapsed, setCollapsed] = useState(false);

  // Restore the saved preference after mount (localStorage is unavailable
  // during server rendering, so the first paint is always the expanded look).
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1");
    } catch { /* storage disabled */ }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("sidebar-collapsed", collapsed);
    return () => { document.documentElement.classList.remove("sidebar-collapsed"); };
  }, [collapsed]);

  function toggle() {
    setCollapsed((current) => {
      const next = !current;
      try { localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0"); } catch { /* storage disabled */ }
      return next;
    });
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="sidebar-brand">
          <Logo size={38} iconOnly={collapsed} />
          <button className="sidebar-toggle" onClick={toggle} aria-label={collapsed ? "Expand navigation" : "Collapse navigation"} title={collapsed ? "Expand navigation" : "Collapse navigation"}>
            {collapsed ? <ChevronsRight size={16} aria-hidden /> : <ChevronsLeft size={16} aria-hidden />}
          </button>
        </div>
      </div>
      <nav aria-label="Dashboard navigation">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={`nav-item ${pathname.startsWith(href) ? "active" : ""}`} title={collapsed ? label : undefined}>
            <Icon size={18} aria-hidden />{!collapsed && <span>{label}</span>}
            {href === "/reports" && unread > 0 && (
              <b className="nav-badge" aria-label={`${unread} unread reports`}>
                {unread > 99 ? "99+" : unread}
              </b>
            )}
          </Link>
        ))}
      </nav>
      <div className="sidebar-foot">
        <div className="user-chip">
          <span className="avatar">{session.displayName.split(/\s+/).map((word) => word[0]).join("").slice(0, 2).toUpperCase() || "?"}</span>
          {!collapsed && <div className="user-meta"><strong>{session.displayName}</strong><small>{session.position ?? "Barangay Official"}</small></div>}
        </div>
        <button type="button" className="sidebar-signout" onClick={() => { clearSession(); router.replace("/login"); }}>
          <span className="signout-long">Sign out</span><span className="signout-short">Out</span>
        </button>
        {!collapsed && <small className="sidebar-version">Brgy. {BARANGAY} · v1.0</small>}
      </div>
    </aside>
  );
}
