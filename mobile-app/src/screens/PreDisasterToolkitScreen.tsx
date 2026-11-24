import React, { useEffect, useState } from "react";
import { Image, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Check } from "lucide-react-native";
import { SvgUri } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "PreDisasterToolkit">;
const GO_BAG: { key: string; label: string; icon: number }[] = [
  { key: "water", label: "Water (at least 3 days)", icon: require("../assets/icons/Water.svg") },
  { key: "food", label: "Ready-to-eat food", icon: require("../assets/icons/RTE-Food.svg") },
  { key: "first-aid", label: "First-aid kit", icon: require("../assets/icons/icon-firstaid.svg") },
  { key: "flashlight", label: "Flashlight", icon: require("../assets/icons/icon-flashlight.svg") },
  { key: "batteries", label: "Batteries / power bank", icon: require("../assets/icons/icon-batteries.svg") },
  { key: "documents", label: "Important documents", icon: require("../assets/icons/icon-documents.svg") },
  { key: "medicines", label: "Medicines", icon: require("../assets/icons/Medicines.svg") },
  { key: "clothes", label: "Clothes", icon: require("../assets/icons/icon-clothes.svg") },
  { key: "hygiene", label: "Hygiene supplies", icon: require("../assets/icons/icon-hygiene.svg") },
];
const EVACUATION_CENTER = { name: "Batangas City Coliseum", distance: "Demo listing; confirm with barangay officials" };
const evacuationCenterIcon = require("../assets/icons/icon-evacuation.svg");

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
};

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
      <View style={styles.headerShadow}>
        <View style={[styles.header, { minHeight: 105 + insets.top, paddingTop: insets.top }]}>
          <LinearGradient
            colors={["#171719", "#8a260d", "#fe9000", "#ad4804", "#5c0007"]}
            locations={[0, 0.15385, 0.70571, 0.90504, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Txt size={28} color={ui.white} style={styles.backArrow}>←</Txt>
          </Pressable>
          <Txt
            size={24}
            weight="bold"
            color={ui.white}
            accessibilityRole="header"
            style={styles.headerTitle}
          >
            Pre-Disaster Toolkit
          </Txt>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: 24 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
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
            {GO_BAG.map(({ key, label, icon }) => {
              const isChecked = checked.includes(key);
              return (
                <Pressable
                  key={key}
                  style={styles.item}
                  onPress={() => toggle(key)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isChecked }}
                >
                  <SvgUri uri={Image.resolveAssetSource(icon).uri} width={24} height={24} />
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
            Find the nearest active evacuation center in your area
          </Txt>
          <View style={styles.center}>
            <SvgUri
              uri={Image.resolveAssetSource(evacuationCenterIcon).uri}
              width={32}
              height={32}
            />
            <View style={styles.centerText}>
              <Txt size={15} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>
                {EVACUATION_CENTER.name}
              </Txt>
              <Txt size={12} color={ui.muted} style={styles.bodyText}>
                {EVACUATION_CENTER.distance}
              </Txt>
            </View>
          </View>
          <Pressable
            style={({ pressed }) => [styles.navigateButton, pressed && styles.pressed]}
            onPress={navigate}
            accessibilityRole="button"
          >
            <Txt size={14} weight="semibold" color={ui.white} style={styles.nunitoSemibold}>
              Navigate
            </Txt>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.background },
  headerShadow: {
    backgroundColor: ui.dark,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: "#000000",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  backArrow: { lineHeight: 32, marginTop: -3 },
  headerTitle: { flex: 1, fontFamily: fonts.workSansBold, lineHeight: 32 },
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
  center: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  centerText: { flex: 1, gap: 2 },
  navigateButton: {
    width: "100%",
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: ui.orange,
  },
  pressed: { opacity: 0.82 },
});
