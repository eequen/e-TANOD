import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "../context/AuthContext";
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

/** Unread bulletin count for the home bell, refreshed whenever the screen
 *  regains focus (so returning from the inbox clears the badge). */
export function useUnreadBulletins(): number {
  const { session } = useAuth();
  const [count, setCount] = useState(0);
  const myPurok = session?.household?.zone?.trim() ?? null;

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([getReadBroadcastIds(), broadcastsApi.list(50)])
        .then(([readIds, rows]) => {
          if (!active) return;
          const visible = rows.filter((item) => bulletinVisibleToPurok(item, myPurok));
          setCount(visible.filter((item) => !readIds.includes(item.broadcastId)).length);
        })
        .catch(() => {
          // Feed unreachable: show no badge rather than a stale one.
          if (active) setCount(0);
        });
      return () => { active = false; };
    }, [myPurok])
  );

  return count;
}
