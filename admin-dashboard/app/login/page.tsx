"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ErrorBanner from "@/components/ErrorBanner";
import Logo from "@/components/Logo";
import { api, getSafeErrorMessage, getSession, saveSession, type AdminSession } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [officialId, setOfficialId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showReset, setShowReset] = useState(false);

  useEffect(() => { if (getSession()) router.replace("/map"); }, [router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(null);
    try {
      const session = await api<AdminSession>("/api/auth/admin-login", { method: "POST", body: JSON.stringify({ officialId, password }) });
      saveSession(session);
      router.replace("/map");
    } catch (cause) {
      setError(getSafeErrorMessage(cause));
    } finally { setBusy(false); }
  }

  return (
    <div className="login">
      <section className="login-hero"><div className="login-hero-inner">
        <Logo size={64} />
        <p className="login-tagline">Every-home Tracking and Alert Network for Disaster Casualty Reporting</p>
        <h2>From residents to responders,<br />from reports to action.</h2>
        <div className="login-stats">
          <div><strong>Verified</strong><span>census-matched reports</span></div>
          <div><strong>50 m</strong><span>incident clustering</span></div>
          <div><strong>Local</strong><span>barangay response</span></div>
        </div>
      </div></section>
      <section className="login-form-wrap"><form className="login-form" onSubmit={submit}>
        <Logo size={30} variant="dark" />
        <h1>Official sign in</h1><p className="muted">For barangay officials and authorized staff.</p>
        <label htmlFor="official-id">Official ID</label>
        <input id="official-id" className="field" value={officialId} onChange={(event) => setOfficialId(event.target.value)} placeholder="Official ID" autoComplete="username" required />
        <div className="row-between"><label htmlFor="admin-password">Password</label><button type="button" className="link-btn danger" onClick={() => setShowReset((value) => !value)}>Forgot password?</button></div>
        <input id="admin-password" className="field" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
        {showReset && <p className="notice">Password resets are handled by the system administrator. Contact the Barangay Hall.</p>}
        {error && <ErrorBanner message={error} />}
        <button className="btn btn-yellow" disabled={busy}>{busy ? "Signing in…" : "Log in"}</button>
        <p className="muted small">Residents should sign in through the e-TANOD mobile app.</p>
      </form></section>
    </div>
  );
}
