"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, BellOff, Volume2, VolumeX, X } from "lucide-react";
import DisasterIcon from "./DisasterIcon";
import Pill from "./Pill";
import ProtectedPhoto from "./ProtectedPhoto";
import { photoSrc } from "@/lib/api";
import { priorityTone, timeAgo } from "@/lib/format";
import { useReportStream } from "@/lib/reportStream";
import type { ReportArrival } from "@/lib/types";

/** Routes where a card would block work: those get a quiet corner chip instead. */
const QUIET_ROUTES = ["/official-reports", "/broadcast", "/reports"];
const AUTO_DISMISS_MS = 10_000;
const MUTE_KEY = "etanod.notify.muted";

type NotificationsValue = {
  unread: number;
  muted: boolean;
  toggleMuted: () => void;
};

const NotificationsContext = createContext<NotificationsValue>({
  unread: 0,
  muted: false,
  toggleMuted: () => {},
});

export function useNotifications() {
  return useContext(NotificationsContext);
}

/* One AudioContext reused for every chime; created lazily because browsers
   require (or strongly prefer) a user gesture before audio can play. */
let audioContext: AudioContext | null = null;

function playChime() {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    audioContext ??= new Ctor();
    const ctx = audioContext;
    if (ctx.state === "suspended") void ctx.resume();
    const start = ctx.currentTime;
    // Two short rising tones: a light "incoming" ping rather than an alarm.
    [880, 1174.66].forEach((frequency, index) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      const at = start + index * 0.14;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.22, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.32);
    });
  } catch {
    /* audio unavailable — the visual notification still appears */
  }
}

/**
 * Real-time incoming-report notifications. Owns the SSE subscription
 * (useReportStream) and renders either a centre-screen card or, on busy
 * screens (printing / broadcasting / verifying), a quiet corner chip that
 * reveals the same card on click. The Sidebar reads `unread` for its badge.
 */
export default function ReportNotifications({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [queue, setQueue] = useState<ReportArrival[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [unread, setUnread] = useState(0);
  const [muted, setMuted] = useState(false);
  const seen = useRef<Set<number>>(new Set());
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  useEffect(() => {
    try {
      setMuted(localStorage.getItem(MUTE_KEY) === "1");
    } catch {
      /* storage disabled */
    }
  }, []);

  // The Reports screen is where reports get reviewed — arriving there clears the badge.
  useEffect(() => {
    if (pathname === "/reports") setUnread(0);
  }, [pathname]);

  useReportStream((report) => {
    if (seen.current.has(report.reportId)) return;
    seen.current.add(report.reportId);
    setQueue((items) =>
      items.some((item) => item.reportId === report.reportId) ? items : [...items, report],
    );
    if (pathnameRef.current !== "/reports") setUnread((count) => count + 1);
    if (!muted) playChime();
  });

  const current = queue[0] ?? null;
  const quiet = QUIET_ROUTES.some((route) => pathname === route);
  const showModal = current !== null && (!quiet || revealed);

  const dismissCurrent = useCallback(() => {
    setQueue((items) => items.slice(1));
  }, []);

  // One card at a time: the shown report auto-dismisses after ~10 seconds.
  useEffect(() => {
    if (!showModal || !current) return;
    const timer = setTimeout(dismissCurrent, AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [showModal, current, dismissCurrent]);

  // Queue drained → the next arrival on a busy screen starts from the chip again.
  useEffect(() => {
    if (queue.length === 0) setRevealed(false);
  }, [queue.length]);

  // Escape closes the card without touching the rest of the queue.
  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismissCurrent();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showModal, dismissCurrent]);

  const toggleMuted = useCallback(() => {
    setMuted((was) => {
      const next = !was;
      try {
        localStorage.setItem(MUTE_KEY, next ? "1" : "0");
      } catch {
        /* storage disabled */
      }
      return next;
    });
  }, []);

  const openReport = useCallback(
    (report: ReportArrival) => {
      setQueue((items) => items.filter((item) => item.reportId !== report.reportId));
      router.push(report.clusterId ? `/clusters/${report.clusterId}` : "/reports");
    },
    [router],
  );

  const value = useMemo(
    () => ({ unread, muted, toggleMuted }),
    [unread, muted, toggleMuted],
  );

  const photoUrl = current ? photoSrc(current.photoUrl) : null;
  const waiting = queue.length - 1;

  return (
    <NotificationsContext.Provider value={value}>
      {children}

      {quiet && current && !showModal && (
        <div className="notify-chip">
          <button
            type="button"
            className="notify-chip-main"
            onClick={() => setRevealed(true)}
            aria-label={`Show ${queue.length} incoming ${queue.length === 1 ? "report" : "reports"}`}
          >
            <Bell size={15} aria-hidden />
            <span>
              {queue.length} new {queue.length === 1 ? "report" : "reports"}
            </span>
          </button>
          <button
            type="button"
            className="notify-chip-mute"
            onClick={toggleMuted}
            aria-label={muted ? "Unmute alert sound" : "Mute alert sound"}
            title={muted ? "Unmute sound" : "Mute sound"}
          >
            {muted ? <VolumeX size={14} aria-hidden /> : <Volume2 size={14} aria-hidden />}
          </button>
        </div>
      )}

      {showModal && current && (
        <div className="notify-backdrop" role="presentation" onClick={dismissCurrent}>
          <div
            className="notify-card"
            role="alertdialog"
            aria-modal="true"
            aria-label="New report received"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="notify-head">
              <span className="notify-live" aria-hidden />
              <strong>New report</strong>
              <time className="notify-when">{timeAgo(current.createdAt)}</time>
              {waiting > 0 && (
                <span className="notify-more">
                  {waiting} more waiting
                </span>
              )}
              <button
                type="button"
                className="notify-icon"
                onClick={toggleMuted}
                aria-label={muted ? "Unmute alert sound" : "Mute alert sound"}
              >
                {muted ? <VolumeX size={15} aria-hidden /> : <Volume2 size={15} aria-hidden />}
              </button>
              <button
                type="button"
                className="notify-icon"
                onClick={dismissCurrent}
                aria-label="Dismiss notification"
              >
                <X size={16} aria-hidden />
              </button>
            </div>

            <div className="notify-body">
              <div className="notify-tags">
                <DisasterIcon type={current.disasterType} size={18} withLabel />
                <Pill tone={priorityTone(current.priority)}>{current.priority}</Pill>
                <span className="notify-ticket">{current.ticket}</span>
              </div>

              <div className="notify-who">
                <strong>{current.reporterName}</strong>
                <small>
                  {[current.zone, current.address].filter(Boolean).join(" · ") ||
                    "Location unavailable"}
                </small>
              </div>

              <p className="notify-desc">
                {current.description?.trim() || "No description provided."}
              </p>

              {photoUrl && (
                <div className="notify-photo">
                  <ProtectedPhoto src={photoUrl} alt={`Photo from ${current.reporterName}`} />
                </div>
              )}
            </div>

            <div className="notify-actions">
              <button type="button" className="btn btn-maroon" onClick={() => openReport(current)}>
                Open report
              </button>
              <button type="button" className="btn btn-white" onClick={dismissCurrent}>
                Dismiss
              </button>
            </div>

            <div className="notify-timer" key={current.reportId}>
              <span />
            </div>
          </div>
        </div>
      )}
    </NotificationsContext.Provider>
  );
}
