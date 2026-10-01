import React, { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Backpack, BatteryFull, CircleCheck, Droplet, FileText, LucideIcon, Navigation, Pill, Shirt, Siren, SquarePlus, Utensils, Zap } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScreenHeader } from "../components/ScreenHeader";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { StepHeading } from "../components/StepHeading";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "PreDisasterToolkit">;
const GO_BAG: { key: string; label: string; icon: LucideIcon }[] = [
  { key: "water", label: "Water (at least 3 days)", icon: Droplet },
  { key: "food", label: "Ready-to-eat food", icon: Utensils },
  { key: "first-aid", label: "First-aid kit", icon: SquarePlus },
  { key: "flashlight", label: "Flashlight", icon: Zap },
  { key: "batteries", label: "Batteries / power bank", icon: BatteryFull },
  { key: "documents", label: "Important documents", icon: FileText },
  { key: "medicines", label: "Medicines", icon: Pill },
  { key: "clothes", label: "Clothes", icon: Shirt },
  { key: "hygiene", label: "Hygiene supplies", icon: Backpack },
];
const EVACUATION_CENTER = { name: "Batangas City Coliseum", distance: "Demo listing; confirm with barangay officials" };

export default function PreDisasterToolkitScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const storageKey = `etanod.gobag.${session?.accountId ?? "guest"}`;
  const [checked, setChecked] = useState<string[]>([]);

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

  const total = GO_BAG.length;
  const done = GO_BAG.filter((item) => checked.includes(item.key)).length;
  const navigate = () => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(EVACUATION_CENTER.name)}`);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScreenHeader title="Pre-Disaster Toolkit" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: 28 + insets.bottom }]}>
        <View style={styles.between}>
          <StepHeading step={1} title="Go-Bag Checklist" />
          <View style={styles.countBadge}><Txt size={11} weight="bold" color={colors.maroonDark}>{done}/{total}</Txt></View>
        </View>
        <Txt size={11} color={colors.muted}>Make sure your household has these essentials ready.</Txt>
        <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${(done / total) * 100}%` }]} /></View>
        <View style={styles.list}>
          {GO_BAG.map(({ key, label, icon: Icon }) => {
            const isChecked = checked.includes(key);
            return (
              <Pressable key={key} style={styles.item} onPress={() => toggle(key)} accessibilityRole="checkbox" accessibilityState={{ checked: isChecked }}>
                <Icon size={18} color={colors.maroon} />
                <Txt size={13} weight="medium" style={styles.flex}>{label}</Txt>
                <View style={[styles.checkbox, isChecked && styles.checkboxOn]}>{isChecked ? <CircleCheck size={14} color={colors.maroonDark} /> : null}</View>
              </Pressable>
            );
          })}
        </View>
        <StepHeading step={2} title="Evacuation Centers" />
        <Txt size={11} color={colors.muted}>Confirm active evacuation center information with barangay officials.</Txt>
        <View style={styles.center}>
          <Siren size={24} color={colors.maroon} />
          <View style={styles.centerText}><Txt size={13} weight="bold">{EVACUATION_CENTER.name}</Txt><Txt size={11} color={colors.muted}>{EVACUATION_CENTER.distance}</Txt></View>
          <Pressable style={styles.navigateButton} onPress={navigate} accessibilityRole="button"><Navigation size={14} color={colors.white} /><Txt size={11} weight="bold" color={colors.white}>Navigate</Txt></Pressable>
        </View>
      </ScrollView>
      <ResidentBottomBar active="Home" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  body: { paddingHorizontal: 20, paddingTop: 20, gap: 16 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  countBadge: { backgroundColor: colors.gold, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  progressTrack: { height: 8, borderRadius: 8, backgroundColor: colors.surface, overflow: "hidden" },
  progressFill: { height: 8, borderRadius: 8, backgroundColor: colors.gold },
  list: { gap: 8 },
  item: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.surface, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10 },
  checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
  checkboxOn: { backgroundColor: colors.gold, borderColor: colors.goldBorder },
  center: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.surface, borderRadius: 10, padding: 14 },
  centerText: { flex: 1, gap: 2 },
  navigateButton: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.maroonDark, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
});