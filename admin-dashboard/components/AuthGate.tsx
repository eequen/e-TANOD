"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSession, type AdminSession } from "@/lib/api";

const SessionContext = createContext<AdminSession | null>(null);

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside <AuthGate>");
  return session;
}

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const current = getSession();
    if (!current) router.replace("/login");
    setSession(current);
    setChecked(true);
  }, [router]);

  if (!checked) return <div className="route-loading" role="status">Opening your dashboard…</div>;
  if (!session) return null;
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
