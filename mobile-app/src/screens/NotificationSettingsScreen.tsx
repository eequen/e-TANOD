import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronLeft,
  CircleAlert,
  CloudSun,
  Info,
  Megaphone,
} from "lucide-react-native";
import { ErrorBanner } from "../components/ErrorBanner";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { broadcastsApi, BroadcastFeedItem, getErrorMessage } from "../services/api";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "NotificationSettings">;

const PREFS_KEY = "etanod.alertPrefs";
type AlertPrefs = { evacuate: boolean; advisory: boolean; allClear: boolean };
const DEFAULT_PREFS: AlertPrefs = { evacuate: true, advisory: true, allClear: true };

const PREF_ROWS: {
  key: keyof AlertPrefs;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
}[] = [
  {
    key: "evacuate",
    title: "Evacuation orders",
    subtitle: "Act immediately and move to the evacuation center",
    icon: AlertTriangle,
  },
  {
    key: "advisory",
    title: "Advisories",
    subtitle: "Weather and safety updates from the barangay",
    icon: CloudSun,
  },
  {
    key: "allClear",
    title: "All-clear notices",
    subtitle: "Confirmation that an alert has ended",
    icon: CheckCircle2,
  },
];

const KIND_TO_PREF: Record<string, keyof AlertPrefs> = {
  Evacuate: "evacuate",
  Advisory: "advisory",
  "All clear": "allClear",
};

function kindTone(kind: string): { bg: string; fg: string } {
  if (kind === "Evacuate") return { bg: colors.red, fg: colors.white };
  if (kind === "All clear") return { bg: colors.white, fg: colors.green };
  return { bg: colors.gold, fg: colors.maroonDark };
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

const HEADER_GRADIENT = {
  colors: ["#171719", "#8A260D", "#FE9000", "#7B000A"] as const,
  locations: [0, 0.15385, 0.30769, 1] as const,
  start: { x: 0, y: 0 },
  end: { x: 1, y: 0 },
};

export default function NotificationSettingsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [prefs, setPrefs] = useState<AlertPrefs>(DEFAULT_PREFS);
  const [bulletins, setBulletins] = useState<BroadcastFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(PREFS_KEY)
      .then((saved) => {
        if (saved) setPrefs({ ...DEFAULT_PREFS, ...(JSON.parse(saved) as Partial<AlertPrefs>) });
      })
      .catch(() => {
        /* keep defaults */
      });
  }, []);

  useEffect(() => {
    let active = true;
    broadcastsApi
      .list(20)
      .then((rows) => {
        if (active) setBulletins(rows);
      })
      .catch((cause) => {
        if (active) setError(getErrorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => setStatus(null), 2200);
    return () => clearTimeout(t);
  }, [status]);

  const toggle = (key: keyof AlertPrefs, title: string, value: boolean) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    setStatus(`${title} ${value ? "on" : "off"}`);
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => {
      /* device-only preference */
    });
  };

  const visible = bulletins.filter((item) => {
    const prefKey = KIND_TO_PREF[item.kind];
    return prefKey ? prefs[prefKey] : true;
  });
  const allOff = !prefs.evacuate && !prefs.advisory && !prefs.allClear;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      {/* Gradient header */}
      <LinearGradient
        colors={[...HEADER_GRADIENT.colors]}
        locations={[...HEADER_GRADIENT.locations]}
        start={HEADER_GRADIENT.start}
        end={HEADER_GRADIENT.end}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ChevronLeft size={22} color="#FFFFFF" />
          </Pressable>
          <Txt size={20} weight="bold" color="#FFFFFF">
            Notifications
          </Txt>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Notice card */}
        <View style={styles.noticeCard}>
          <View style={styles.noticeIcon}>
            <Info size={18} color="#FFFFFF" />
          </View>
          <Txt size={14} color="#69666A" style={styles.noticeText}>
            Preferences are saved on this device. Bulletins are delivered inside this app — SMS and
            push delivery are not yet available.
          </Txt>
        </View>

        {/* Alert preferences */}
        <View style={styles.sectionHeader}>
          <Bell size={22} color="#262626" />
          <Txt size={20} weight="bold" color="#262626">
            Alert preferences
          </Txt>
        </View>

        <View style={styles.card}>
          {PREF_ROWS.map(({ key, title, subtitle, icon: Icon }, index) => (
            <View
              key={key}
              style={[styles.prefRow, index > 0 && styles.prefRowBorder]}
            >
              <View style={styles.prefIcon}>
                <Icon size={20} color="#FFFFFF" />
              </View>

              <Pressable
                style={styles.prefText}
                onPress={() => toggle(key, title, !prefs[key])}
                accessibilityRole="button"
              >
                <Txt size={14} weight="semibold" color="#262626">
                  {title}
                </Txt>
                <Txt size={12} color="#69666A">
                  {subtitle}
                </Txt>
              </Pressable>

              <Switch
                value={prefs[key]}
                onValueChange={(value) => toggle(key, title, value)}
                trackColor={{ true: "#FE9000", false: "#DDD9D5" }}
                thumbColor="#FFFFFF"
                ios_backgroundColor="#DDD9D5"
                accessibilityLabel={`${title} alerts`}
              />
            </View>
          ))}
        </View>

        {/* Barangay bulletins */}
        <View style={styles.sectionHeader}>
          <Megaphone size={22} color="#262626" />
          <Txt size={20} weight="bold" color="#262626">
            Barangay bulletins
          </Txt>
          <Pressable
            onPress={() => navigation.navigate("BroadcastInbox")}
            hitSlop={8}
            style={styles.viewAll}
            accessibilityRole="button"
            accessibilityLabel="View all barangay bulletins"
          >
            <Txt size={13} weight="bold" color="#8A260D">
              View all
            </Txt>
          </Pressable>
        </View>

        {error && <ErrorBanner message={error} />}

        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={colors.maroon} size="large" />
          </View>
        )}

        {!loading &&
          visible.map((item) => {
            const tone = kindTone(item.kind);
            return (
              <View key={item.broadcastId} style={styles.bulletin}>
                <View style={styles.bulletinTop}>
                  <View style={[styles.kindPill, { backgroundColor: tone.bg }]}>
                    <Txt size={10} weight="bold" color={tone.fg}>
                      {item.kind.toUpperCase()}
                    </Txt>
                  </View>
                  <Txt size={11} color="#69666A">
                    {formatDate(item.createdAt)}
                  </Txt>
                </View>
                <Txt size={14} weight="bold" color="#262626">
                  {item.title}
                </Txt>
                <Txt size={13} color="#69666A" style={styles.message}>
                  {item.message}
                </Txt>
              </View>
            );
          })}

        {!loading && !error && bulletins.length === 0 && (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <CircleAlert size={26} color="#69666A" />
            </View>
            <Txt size={14} color="#69666A" style={styles.emptyText}>
              No bulletins yet from the barangay.
            </Txt>
          </View>
        )}

        {!loading && !error && bulletins.length > 0 && visible.length === 0 && (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <CircleAlert size={26} color="#69666A" />
            </View>
            <Txt size={14} color="#69666A" style={styles.emptyText}>
              {allOff
                ? "All alert types are turned off."
                : "No bulletins match your alert preferences."}
            </Txt>
          </View>
        )}
      </ScrollView>

      {/* Status toast */}
      {status && (
        <View
          style={[
            styles.toast,
            { bottom: Math.max(insets.bottom, 16) + 96 },
          ]}
        >
          <Txt size={14} weight="semibold" color="#FFFFFF">
            {status} · saved on this device
          </Txt>
        </View>
      )}

      <View style={{ paddingBottom: Math.max(insets.bottom, 16) - 12 }}>
        <ResidentBottomBar />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F5F4F2",
  },

  /* Header */
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 172,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
    zIndex: 1,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 24,
    paddingTop: 52,
  },
  backButton: {
    width: 40,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },

  /* Scroll */
  scroll: {
    flex: 1,
    zIndex: 2,
  },
  scrollContent: {
    paddingTop: 120,
    paddingHorizontal: 24,
    paddingBottom: 40,
    gap: 16,
  },

  /* Notice */
  noticeCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#262626",
    padding: 16,
    shadowColor: "#1F140F",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 3,
  },
  noticeIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#262626",
    alignItems: "center",
    justifyContent: "center",
  },
  noticeText: {
    flex: 1,
    lineHeight: 20,
  },

  /* Sections */
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 4,
    marginTop: 4,
  },
  viewAll: { marginLeft: "auto" },

  /* Preferences card */
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#DDD9D5",
    padding: 16,
    gap: 16,
    shadowColor: "#1F140F",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 2,
  },
  prefRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  prefRowBorder: {
    borderTopWidth: 1,
    borderTopColor: "#F0EDEA",
    paddingTop: 16,
  },
  prefIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#262626",
    alignItems: "center",
    justifyContent: "center",
  },
  prefText: {
    flex: 1,
    gap: 3,
  },

  /* Bulletins */
  bulletin: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#DDD9D5",
    padding: 16,
    gap: 6,
    shadowColor: "#1F140F",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 2,
  },
  bulletinTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 2,
  },
  kindPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  message: {
    lineHeight: 18,
  },

  /* Empty / Loading */
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#DDD9D5",
    padding: 24,
    alignItems: "center",
    gap: 14,
    shadowColor: "#1F140F",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 2,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#F5F4F2",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    textAlign: "center",
    lineHeight: 20,
  },
  loadingBox: {
    paddingVertical: 40,
    alignItems: "center",
  },

  /* Toast */
  toast: {
    position: "absolute",
    alignSelf: "center",
    backgroundColor: "#262626",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    zIndex: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
});