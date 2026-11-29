import React, { useEffect, useState } from "react";
import { Image, Linking, Pressable, StyleSheet, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Check, Navigation } from "lucide-react-native";
import type { SvgProps } from "react-native-svg";
import WaterIcon from "../assets/icons/Water.svg";
import RteFoodIcon from "../assets/icons/RTE-Food.svg";
import FirstAidIcon from "../assets/icons/icon-firstaid.svg";
import FlashlightIcon from "../assets/icons/icon-flashlight.svg";
import BatteriesIcon from "../assets/icons/icon-batteries.svg";
import DocumentsIcon from "../assets/icons/icon-documents.svg";
import MedicinesIcon from "../assets/icons/Medicines.svg";
import ClothesIcon from "../assets/icons/icon-clothes.svg";
import HygieneIcon from "../assets/icons/icon-hygiene.svg";
import EvacuationCenterIcon from "../assets/icons/icon-evacuation.svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CollapsingHeader, PROFILE_HEADER_DESIGN } from "../components/CollapsingHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { evacuationCentersApi, EvacuationCenter } from "../services/api";
import { fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "PreDisasterToolkit">;
const GO_BAG: { key: string; label: string; icon: React.ComponentType<SvgProps> }[] = [
  { key: "water", label: "Water (at least 3 days)", icon: WaterIcon },
  { key: "food", label: "Ready-to-eat food", icon: RteFoodIcon },
  { key: "first-aid", label: "First-aid kit", icon: FirstAidIcon },
  { key: "flashlight", label: "Flashlight", icon: FlashlightIcon },
  { key: "batteries", label: "Batteries / power bank", icon: BatteriesIcon },
  { key: "documents", label: "Important documents", icon: DocumentsIcon },
  { key: "medicines", label: "Medicines", icon: MedicinesIcon },
  { key: "clothes", label: "Clothes", icon: ClothesIcon },
  { key: "hygiene", label: "Hygiene supplies", icon: HygieneIcon },
];

function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}

const FACILITY_LABEL: Record<string, string> = {
  school: "School",
  coliseum: "Coliseum",
  community_center: "Community center",
  church: "Church",
  municipal_hall: "City hall",
  barangay_hall: "Barangay hall",
  covered_court: "Covered court",
  other: "Shelter",
};

const ui = {
  background: "#f5f4f2",
  text: "#262626",
  muted: "#69666a",
  border: "#ddd9d5",
  white: "#ffffff",
  peach: "#fff1df",
  orange: "#ff8c00",
  red: "#d9081b",
  dark: "#171719",
  teal: "#0f766e",
};

export default function PreDisasterToolkitScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const storageKey = `etanod.gobag.${session?.accountId ?? "guest"}`;
  const [checked, setChecked] = useState<string[]>([]);
  const [centers, setCenters] = useState<EvacuationCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(storageKey)
      .then((saved) => { if (saved) setChecked(JSON.parse(saved) as string[]); })
      .catch(() => undefined);
  }, [storageKey]);

  const toggle = (key: string) => {
    const next = checked.includes(key) ? checked.filter((item) => item !== key) : [...checked, key];
    setChecked(next);
    AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() => undefined);
  };

  // Fetch nearest centers from the resident's reference point (live GPS if on,
  // otherwise household). Matches the map screen behavior.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const ref = session?.household
          ? { latitude: session.household.latitude, longitude: session.household.longitude }
          : undefined;
        const data = await evacuationCentersApi.list(ref, 10);
        if (!cancelled) {
          setCenters(data);
          setLoading(false);
        }
      } catch {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [session?.household?.householdId]);

  const total = GO_BAG.length;
  const done = GO_BAG.filter((item) => checked.includes(item.key)).length;

  const navigate = (name: string) => {
    void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`);
  };

  return (
    <View style={styles.screen}>
      <CollapsingHeader
        eyebrow="BE PREPARED"
        title="Pre-Disaster Toolkit"
        subtitle="Get ready before an emergency"
        onBack={() => navigation.goBack()}
        design={PROFILE_HEADER_DESIGN}
        contentTopGap={12}
        contentStyle={[styles.body, { paddingBottom: 24 + insets.top }]}
      >
        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={styles.stepCircle}>
              <Txt size={16} weight="bold" color={ui.red} style={styles.workSansText}>1</Txt>
            </View>
            <Txt size={22} weight="bold" color={ui.text} style={[styles.cardTitle, styles.workSansText]}>
              Go-Bag Checklist
            </Txt>
            <View style={styles.countBadge}>
              <Txt size={13} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>
                {done}/{total}
              </Txt>
            </View>
          </View>
          <Txt size={14} color={ui.muted} style={styles.bodyText}>
            Make sure your household has these essentials ready
          </Txt>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${(done / total) * 100}%` }]} />
          </View>
          <View style={styles.list}>
            {GO_BAG.map(({ key, label, icon: Icon }) => {
              const isChecked = checked.includes(key);
              return (
                <Pressable
                  key={key}
                  style={styles.item}
                  onPress={() => toggle(key)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isChecked }}
                >
                  <Icon width={24} height={24} />
                  <Txt size={15} color={ui.text} style={[styles.itemLabel, styles.bodyText]}>
                    {label}
                  </Txt>
                  <View style={[styles.checkbox, isChecked ? styles.checkboxOn : styles.checkboxOff]}>
                    {isChecked ? <Check size={17} color={ui.white} strokeWidth={3} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={styles.stepCircle}>
              <Txt size={16} weight="bold" color={ui.red} style={styles.workSansText}>2</Txt>
            </View>
            <Txt size={22} weight="bold" color={ui.text} style={[styles.cardTitle, styles.workSansText]}>
              Evacuation Centers
            </Txt>
          </View>
          <Txt size={14} color={ui.muted} style={styles.bodyText}>
            Nearest active shelters sorted by distance from your household
          </Txt>
          {loading ? (
            <View style={styles.loading}><Txt size={13} color={ui.muted}>Loading centers…</Txt></View>
          ) : centers.length === 0 ? (
            <View style={styles.empty}><Txt size={13} color={ui.muted}>No active centers found</Txt></View>
          ) : (
            <View style={styles.centerList}>
              {centers.map((center, idx) => (
                <Pressable
                  key={center.centerId}
                  style={styles.centerItem}
                  onPress={() => navigate(center.name)}
                  accessibilityRole="button"
                >
                  <View style={styles.centerIconBg}>
                    <EvacuationCenterIcon width={26} height={26} color={ui.teal} />
                  </View>
                  <View style={styles.centerInfo} testID={`evac-center-${center.centerId}`}>
                    <View style={styles.centerHeader}>
                      <Txt size={15} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>
                        {idx + 1}. {center.name}
                      </Txt>
                      <Txt size={11} weight="semibold" color={ui.teal} style={styles.nunitoSemibold}>
                        {center.facilityType ? FACILITY_LABEL[center.facilityType] ?? center.facilityType : "Shelter"}
                      </Txt>
                    </View>
                    <View style={styles.centerMeta}>
                      {center.address && (
                        <Txt size={12} color={ui.muted} style={styles.bodyText}>{center.address}</Txt>
                      )}
                      {center.barangay && (
                        <Txt size={12} color={ui.muted} style={styles.bodyText}>
                          {center.barangay}, {center.municipality}
                        </Txt>
                      )}
                      <View style={styles.metaRow}>
                        {center.distanceMeters !== null && (
                          <Txt size={12} weight="semibold" color={ui.teal} style={styles.nunitoSemibold}>
                            {formatDistance(center.distanceMeters)}
                          </Txt>
                        )}
                        {center.capacity && (
                          <Txt size={12} color={ui.muted} style={styles.bodyText}>
                            Capacity ~{center.capacity}
                          </Txt>
                        )}
                      </View>
                    </View>
                  </View>
                  <Pressable
                    style={styles.navigateBtn}
                    onPress={(e) => { e.stopPropagation(); navigate(center.name); }}
                    accessibilityLabel={`Navigate to ${center.name}`}
                  >
                    <Navigation size={18} color={ui.white} />
                  </Pressable>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </CollapsingHeader>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.background },
  body: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  card: {
    gap: 14,
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: ui.border,
    backgroundColor: ui.white,
    shadowColor: "#1f140f",
    shadowOpacity: 0.07,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  cardHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  stepCircle: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17,
    backgroundColor: ui.peach,
  },
  cardTitle: { flex: 1, lineHeight: 28 },
  workSansText: { fontFamily: fonts.workSansBold },
  countBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: ui.peach,
  },
  nunitoSemibold: { fontFamily: fonts.nunitoSemibold },
  bodyText: { fontFamily: fonts.nunitoRegular, lineHeight: 20 },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: ui.border,
    overflow: "hidden",
  },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: ui.orange },
  list: { gap: 12 },
  item: {
    minHeight: 32,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  itemLabel: { flex: 1, color: ui.text },
  checkbox: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 4,
  },
  checkboxOn: { backgroundColor: ui.red },
  checkboxOff: { backgroundColor: ui.muted },
  loading: { alignItems: "center", padding: 16 },
  empty: { alignItems: "center", padding: 16 },
  centerList: { gap: 12 },
  centerItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ui.border,
    backgroundColor: ui.white,
  },
  centerIconBg: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "#e7f6f4",
  },
  centerInfo: { flex: 1, gap: 4 },
  centerHeader: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  centerMeta: { gap: 2 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  navigateBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: ui.dark,
  },
});
