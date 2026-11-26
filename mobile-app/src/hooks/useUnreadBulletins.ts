import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "../context/AuthContext";
import { usePolling } from "./usePolling";
import { broadcastsApi, BroadcastFeedItem } from "../services/api";

/** Device-local key holding the bulletin IDs this resident has opened. */
export const BROADCAST_READ_KEY = "etanod.readBroadcasts";

/** Purok-targeted bulletins only appear inside the recipient's own purok.
 *  When the device cannot determine its purok, targeted bulletins stay hidden. */
export function bulletinVisibleToPurok(item: BroadcastFeedItem, myPurok: string | null): boolean {
  if (!item.zoneName) return true;
  if (!myPurok) return false;
  return item.zoneName.trim().toLowerCase() === myPurok.toLowerCase();
}

export async function getReadBroadcastIds(): Promise<number[]> {
  try {
    const saved = await AsyncStorage.getItem(BROADCAST_READ_KEY);
    return saved ? (JSON.parse(saved) as number[]) : [];
  } catch {
    return []; // treat everything as unread
  }
}

/** Unread bulletin count for the home bell, refreshed on focus and then
 *  every few seconds while Home stays open, so a newly published bulletin
 *  lights the badge without the resident navigating away and back. */
export function useUnreadBulletins(): number {
  const { session } = useAuth();
  const [count, setCount] = useState(0);
  const myPurok = session?.household?.zone?.trim() ?? null;
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const [readIds, rows] = await Promise.all([getReadBroadcastIds(), broadcastsApi.list(50)]);
      const visible = rows.filter((item) => bulletinVisibleToPurok(item, myPurok));
      setCount(visible.filter((item) => !readIds.includes(item.broadcastId)).length);
    } catch {
      // Feed unreachable: show no badge rather than a stale one.
      setCount(0);
    } finally {
      inFlight.current = false;
    }
  }, [myPurok]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
      return () => { /* keep the last count until the next refresh */ };
    }, [refresh])
  );
  usePolling(refresh, 5000);

  return count;
}
