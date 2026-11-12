import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Bell, CircleAlert, Info, Megaphone } from "lucide-react-native";
import { ErrorBanner } from "../components/ErrorBanner";
import { ScreenHeader } from "../components/ScreenHeader";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { broadcastsApi, BroadcastFeedItem, getErrorMessage } from "../services/api";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "NotificationSettings">;

const PREFS_KEY = "etanod.alertPrefs";
type AlertPrefs = { evacuate: boolean; advisory: boolean; allClear: boolean };
const DEFAULT_PREFS: AlertPrefs = { evacuate: true, advisory: true, allClear: true };

const PREF_ROWS: { key: keyof AlertPrefs; title: string; subtitle: string }[] = [
  { key: "evacuate", title: "Evacuation orders", subtitle: "Act immediately and move to the evacuation center" },
  { key: "advisory", title: "Advisories", subtitle: "Weather and safety updates from the barangay" },
  { key: "allClear", title: "All-clear notices", subtitle: "Confirmation that an alert has ended" },
];

const KIND_TO_PREF: Record<string, keyof AlertPrefs> = { Evacuate: "evacuate", Advisory: "advisory", "All clear": "allClear" };

function kindTone(kind: string): { bg: string; fg: string } {
  if (kind === "Evacuate") return { bg: colors.red, fg: colors.white };
  if (kind === "All clear") return { bg: colors.white, fg: colors.green };
  return { bg: colors.gold, fg: colors.maroonDark };
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

export default function NotificationSettingsScreen({ navigation }: Props) {
  const [prefs, setPrefs] = useState<AlertPrefs>(DEFAULT_PREFS);
  const [bulletins, setBulletins] = useState<BroadcastFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(PREFS_KEY)
      .then((saved) => { if (saved) setPrefs({ ...DEFAULT_PREFS, ...(JSON.parse(saved) as Partial<AlertPrefs>) }); })
      .catch(() => { /* keep defaults */ });
  }, []);

  useEffect(() => {
    let active = true;
    broadcastsApi.list(20)
      .then((rows) => { if (active) setBulletins(rows); })
      .catch((cause) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const toggle = (key: keyof AlertPrefs, value: boolean) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => { /* device-only preference */ });
  };

  const visible = bulletins.filter((item) => {
    const prefKey = KIND_TO_PREF[item.kind];
    return prefKey ? prefs[prefKey] : true;
  });
  const allOff = !prefs.evacuate && !prefs.advisory && !prefs.allClear;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScreenHeader title="Notifications" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.note}><Info size={16} color={colors.maroon} /><Txt size={11} color={colors.maroonDark} style={styles.noteText}>Preferences are saved on this device. Bulletins are delivered inside this app — SMS and push delivery are not yet available.</Txt></View>

        <View style={styles.sectionTitle}><Bell size={18} color={colors.maroon} /><Txt size={15} weight="bold">Alert preferences</Txt></View>
        <View style={styles.card}>
          {PREF_ROWS.map(({ key, title, subtitle }, index) => (
            <View key={key} style={[styles.prefRow, index > 0 && styles.rowBorder]}>
              <View style={styles.prefText}><Txt size={13} weight="bold">{title}</Txt><Txt size={10} color={colors.muted}>{subtitle}</Txt></View>
              <Switch
                value={prefs[key]}
                onValueChange={(value) => toggle(key, value)}
                trackColor={{ true: colors.maroon, false: colors.border }}
                thumbColor={colors.white}
                accessibilityLabel={`${title} alerts`}
              />
            </View>
          ))}
        </View>

        <View style={styles.sectionTitle}><Megaphone size={18} color={colors.maroon} /><Txt size={15} weight="bold">Barangay bulletins</Txt>
          <Pressable onPress={() => navigation.navigate("BroadcastInbox")} hitSlop={8} style={styles.viewAll}><Txt size={12} weight="bold" color={colors.maroon}>View all</Txt></Pressable>
        </View>
        {error && <ErrorBanner message={error} />}
        {loading && <ActivityIndicator color={colors.maroon} />}
        {!loading && visible.map((item) => {
          const tone = kindTone(item.kind);
          return (
            <View key={item.broadcastId} style={styles.bulletin}>
              <View style={styles.bulletinTop}>
                <View style={[styles.kindPill, { backgroundColor: tone.bg }]}><Txt size={9} weight="bold" color={tone.fg}>{item.kind.toUpperCase()}</Txt></View>
                <Txt size={9} color={colors.muted}>{formatDate(item.createdAt)}</Txt>
              </View>
              <Txt size={13} weight="bold">{item.title}</Txt>
              <Txt size={11} color={colors.muted} style={styles.message}>{item.message}</Txt>
            </View>
          );
        })}
        {!loading && !error && bulletins.length === 0 && (
          <View style={styles.empty}><CircleAlert size={22} color={colors.goldBorder} /><Txt size={12} color={colors.muted}>No bulletins yet from the barangay.</Txt></View>
        )}
        {!loading && !error && bulletins.length > 0 && visible.length === 0 && (
          <View style={styles.empty}><CircleAlert size={22} color={colors.goldBorder} /><Txt size={12} color={colors.muted}>{allOff ? "All alert types are turned off." : "No bulletins match your alert preferences."}</Txt></View>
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
  sectionTitle: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  viewAll: { marginLeft: "auto" },
  card: { borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  prefRow: { flexDirection: "row", alignItems: "center", gap: 11, padding: 12 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  prefText: { flex: 1, gap: 3 },
  bulletin: { gap: 5, padding: 12, borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  bulletinTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  kindPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  message: { lineHeight: 16 },
  empty: { alignItems: "center", padding: 20, gap: 9 },
});
