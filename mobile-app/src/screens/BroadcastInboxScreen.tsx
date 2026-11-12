import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { CircleAlert, Info, Megaphone } from "lucide-react-native";
import { ErrorBanner } from "../components/ErrorBanner";
import { ScreenHeader } from "../components/ScreenHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { broadcastsApi, BroadcastFeedItem, getErrorMessage } from "../services/api";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "BroadcastInbox">;

const READ_KEY = "etanod.readBroadcasts";

function kindTone(kind: string): { bg: string; fg: string } {
  if (kind === "Evacuate") return { bg: colors.red, fg: colors.white };
  if (kind === "All clear") return { bg: colors.white, fg: colors.green };
  return { bg: colors.gold, fg: colors.maroonDark };
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

export default function BroadcastInboxScreen({ navigation }: Props) {
  const { session } = useAuth();
  const [items, setItems] = useState<BroadcastFeedItem[]>([]);
  const [readIds, setReadIds] = useState<number[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const myPurok = session?.household?.zone?.trim() ?? null;

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(READ_KEY)
      .then((saved) => { if (active && saved) setReadIds(JSON.parse(saved) as number[]); })
      .catch(() => { /* treat everything as unread */ });
    broadcastsApi.list(50)
      .then((rows) => { if (active) setItems(rows); })
      .catch((cause) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  // Purok-targeted bulletins only appear inside the recipient's own purok.
  // When this device cannot determine its purok, targeted bulletins stay hidden.
  const visible = useMemo(() => items.filter((item) => {
    if (!item.zoneName) return true;
    if (!myPurok) return false;
    return item.zoneName.trim().toLowerCase() === myPurok.toLowerCase();
  }), [items, myPurok]);

  function toggle(id: number) {
    setExpandedId((current) => (current === id ? null : id));
    if (readIds.includes(id)) return;
    const next = [...readIds, id];
    setReadIds(next);
    AsyncStorage.setItem(READ_KEY, JSON.stringify(next)).catch(() => { /* device-only preference */ });
  }

  const unread = visible.filter((item) => !readIds.includes(item.broadcastId)).length;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScreenHeader title="Barangay bulletins" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.note}><Info size={16} color={colors.maroon} /><Txt size={11} color={colors.maroonDark} style={styles.noteText}>Bulletins appear here once the barangay publishes them. SMS and push delivery are not yet available.</Txt></View>
        {unread > 0 && <View style={styles.unreadRow}><Megaphone size={16} color={colors.maroon} /><Txt size={12} weight="bold" color={colors.maroon}>{unread} unread bulletin{unread === 1 ? "" : "s"}</Txt></View>}
        {error && <ErrorBanner message={error} />}
        {loading && <ActivityIndicator color={colors.maroon} />}
        {!loading && visible.map((item) => {
          const tone = kindTone(item.kind);
          const isRead = readIds.includes(item.broadcastId);
          const expanded = expandedId === item.broadcastId;
          return (
            <Pressable key={item.broadcastId} onPress={() => toggle(item.broadcastId)} style={styles.bulletin}>
              <View style={styles.bulletinTop}>
                <View style={[styles.kindPill, { backgroundColor: tone.bg }]}><Txt size={9} weight="bold" color={tone.fg}>{item.kind.toUpperCase()}</Txt></View>
                {!isRead && <View style={styles.newPill}><Txt size={9} weight="bold" color={colors.white}>NEW</Txt></View>}
                <Txt size={9} color={colors.muted}>{formatDate(item.sentAt ?? item.createdAt)}</Txt>
              </View>
              <View style={styles.titleRow}>
                {!isRead && <View style={styles.dot} />}
                <Txt size={13} weight="bold" style={styles.titleText}>{item.title}</Txt>
              </View>
              {item.zoneName && <Txt size={10} weight="bold" color={colors.maroon}>For Purok {item.zoneName} only</Txt>}
              <Txt size={11} color={colors.muted} style={styles.message} numberOfLines={expanded ? undefined : 2}>{item.message}</Txt>
              <Txt size={10} color={colors.maroonDark} style={styles.expandHint}>{expanded ? "Tap to collapse" : "Tap to read more"}</Txt>
            </Pressable>
          );
        })}
        {!loading && !error && visible.length === 0 && (
          <View style={styles.empty}><CircleAlert size={22} color={colors.goldBorder} /><Txt size={12} color={colors.muted}>No bulletins yet from the barangay.</Txt></View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  body: { padding: 17, gap: 11 },
  note: { flexDirection: "row", gap: 8, padding: 11, borderRadius: 9, backgroundColor: colors.blush },
  noteText: { flex: 1, lineHeight: 16 },
  unreadRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  bulletin: { gap: 5, padding: 12, borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  bulletinTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  kindPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  newPill: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, backgroundColor: colors.red },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.red },
  titleText: { flex: 1 },
  message: { lineHeight: 16 },
  expandHint: { textAlign: "right" },
  empty: { alignItems: "center", padding: 20, gap: 9 },
});
