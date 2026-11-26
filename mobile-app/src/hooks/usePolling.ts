import { useEffect, useRef } from "react";
import { AppState, AppStateStatus } from "react-native";
import { useIsFocused } from "@react-navigation/native";

/**
 * Runs `callback` on an interval while the screen is focused and the app is
 * in the foreground, so live views (report status, responder alerts, the
 * bulletin badge) pick up admin changes without the resident navigating away
 * and back. Pauses while backgrounded and refreshes immediately on resume.
 */
export function usePolling(callback: () => void | Promise<void>, intervalMs = 5000): void {
  const focused = useIsFocused();
  const latest = useRef(callback);

  useEffect(() => {
    latest.current = callback;
  });

  useEffect(() => {
    if (!focused) return;

    let timer: ReturnType<typeof setInterval> | null = null;
    const tick = () => {
      void latest.current();
    };
    const start = () => {
      if (timer === null) timer = setInterval(tick, intervalMs);
    };
    const stop = () => {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    };

    if (AppState.currentState === "active") start();

    const subscription = AppState.addEventListener("change", (state: AppStateStatus) => {
      if (state === "active") {
        stop();
        start();
        tick(); // refresh right away after returning from the background
      } else {
        stop();
      }
    });

    return () => {
      stop();
      subscription.remove();
    };
  }, [focused, intervalMs]);
}
