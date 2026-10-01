import AuthGate from "@/components/AuthGate";
import Sidebar from "@/components/Sidebar";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <AuthGate><div className="app"><Sidebar /><main className="main">{children}</main></div></AuthGate>;
}
