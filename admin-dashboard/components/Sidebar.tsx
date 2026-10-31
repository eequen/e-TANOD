"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, FileText, Map, Megaphone, Network, UsersRound } from "lucide-react";
import Logo from "./Logo";
import { BARANGAY } from "@/lib/config";

const NAV = [
  { href: "/map", label: "Live Map", icon: Map },
  { href: "/reports", label: "Reports & Tickets", icon: FileText },
  { href: "/clusters", label: "Incident Clusters", icon: Network },
  { href: "/broadcast", label: "Broadcast", icon: Megaphone },
  { href: "/official-reports", label: "Official Reports", icon: Activity },
  { href: "/census", label: "Census", icon: UsersRound },
];

export default function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="sidebar">
      <div className="sidebar-logo"><Logo size={38} /><p>Every-home Tracking and Alert Network for Disaster Casualty Reporting</p></div>
      <nav aria-label="Dashboard navigation">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={`nav-item ${pathname.startsWith(href) ? "active" : ""}`}>
            <Icon size={18} aria-hidden /><span>{label}</span>
          </Link>
        ))}
      </nav>
      <div className="sidebar-card"><Map size={26} aria-hidden /><strong>Prepared. Alert. Together.</strong></div>
      <small className="sidebar-version">Brgy. {BARANGAY} · v1.0</small>
    </aside>
  );
}
