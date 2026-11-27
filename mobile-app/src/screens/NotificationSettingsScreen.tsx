import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import type { ComponentType } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Info } from "lucide-react-native";
import type { SvgProps } from "react-native-svg";
import { CollapsingHeader } from "../components/CollapsingHeader";
import { Txt } from "../components/Txt";
import type { ProfileStackParamList } from "../navigation/ProfileStack";
import EvacuationOrdersIcon from "../assets/icons/notifications/icon-evacuationorders.svg";
import AdvisoriesIcon from "../assets/icons/notifications/icon-advisories.svg";
import AllClearNoticesIcon from "../assets/icons/notifications/icon-allclearnotices.svg";

type Props = NativeStackScreenProps<ProfileStackParamList, "NotificationSettings">;

const PREFS_KEY = "etanod.alertPrefs";
type AlertPrefs = { evacuate: boolean; advisory: boolean; allClear: boolean };
const DEFAULT_PREFS: AlertPrefs = { evacuate: true, advisory: true, allClear: true };

const PREF_ROWS: {
  key: keyof AlertPrefs;
  title: string;
  subtitle: string;
  icon: ComponentType<SvgProps>;
}[] = [
  {
    key: "evacuate",
    title: "Evacuation orders",
    subtitle: "Act immediately and move to the evacuation center",
    icon: EvacuationOrdersIcon,
  },
  {
    key: "advisory",
    title: "Advisories",
    subtitle: "Weather and safety updates from the barangay",
    icon: AdvisoriesIcon,
  },
  {
    key: "allClear",
    title: "All-clear notices",
    subtitle: "Confirmation that an alert has ended",
    icon: AllClearNoticesIcon,
  },
];

export default function NotificationSettingsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [prefs, setPrefs] = useState<AlertPrefs>(DEFAULT_PREFS);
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

  return (
    <>
      <CollapsingHeader
        eyebrow="STAY INFORMED"
        title="Notifications"
        subtitle="Your alerts and message preferences"
        onBack={() => navigation.goBack()}
        centerHeaderContent
        contentStyle={{ paddingHorizontal: 24, paddingBottom: 120 + insets.bottom }}
      >
        {/* Notice card */}
        <View style={styles.noticeCard}>
          <View style={styles.noticeIcon}>
            <Info size={18} color="#FFFFFF" />
          </View>
          <Txt size={14} color="#69666A" style={styles.noticeText}>
            Preferences are saved on this device. Bulletins and report updates
            are also pushed to your phone; SMS is not available.
          </Txt>
        </View>

        {/* Alert preferences */}
        <View style={styles.sectionHeader}>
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
                <Icon width={42} height={42} />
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
      </CollapsingHeader>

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
    </>
  );
}

const styles = StyleSheet.create({
  /* Notice */
  noticeCard: {
    marginTop: 16,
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
    marginTop: 7,
  },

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

    alignItems: "center",
    justifyContent: "center",
  },
  prefText: {
    flex: 1,
    gap: 3,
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