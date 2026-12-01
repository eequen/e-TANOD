import AuthGate from "@/components/AuthGate";
import ReportNotifications from "@/components/ReportNotifications";
import Sidebar from "@/components/Sidebar";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate>
      <ReportNotifications>
        <div className="app">
          <Sidebar />
          <main className="main">{children}</main>
        </div>
      </ReportNotifications>
    </AuthGate>
  );
}
