import React from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Bell, BriefcaseMedical, CircleCheck, House, LogOut, LucideIcon, MapPin, Users } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Nav = NativeStackNavigationProp<RootStackParamList>;
interface Service { label: string; icon: LucideIcon; onPress: (navigation: Nav) => void; }

const SERVICES: Service[] = [
  { label: "Report Casualty/Damage", icon: House, onPress: (nav) => nav.navigate("ReportCasualty") },
  { label: "Status Tracking", icon: CircleCheck, onPress: (nav) => nav.navigate("Placeholder", { title: "Status Tracking" }) },
  { label: "Pre-Disaster Toolkit", icon: BriefcaseMedical, onPress: (nav) => nav.navigate("PreDisasterToolkit") },
  { label: "Family Headcount", icon: Users, onPress: (nav) => nav.navigate("Placeholder", { title: "Family Headcount" }) },
];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { session, logout } = useAuth();
  const firstName = session?.member?.firstName ?? "Resident";

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <View><Txt size={13} color={colors.white}>Welcome,</Txt><Txt size={26} weight="bold" color={colors.white}>{firstName}</Txt></View>
        <View style={styles.headerActions}>
          <Pressable style={styles.bell} onPress={() => Alert.alert("Notifications", "You have no new notifications.")} accessibilityRole="button" accessibilityLabel="Notifications"><Bell size={18} color={colors.white} /></Pressable>
          <Pressable
            style={styles.bell}
            onPress={() => Alert.alert("Log out?", "You can sign in again anytime.", [
              { text: "Cancel", style: "cancel" },
              { text: "Log out", style: "destructive", onPress: () => { void logout(); } },
            ])}
            accessibilityRole="button"
            accessibilityLabel="Log out"
          >
            <LogOut size={18} color={colors.white} />
          </Pressable>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <View accessibilityLabel="Map preview; static sample markers" style={styles.map}>
          <MapPin size={22} color={colors.pinOrange} /><MapPin size={22} color={colors.pinPink} /><MapPin size={22} color={colors.maroon} />
        </View>
        <Txt size={16} weight="bold" style={styles.servicesTitle}>Services</Txt>
        <View style={styles.grid}>
          {SERVICES.map(({ label, icon: Icon, onPress }) => (
            <Pressable key={label} style={({ pressed }) => [styles.card, pressed && styles.pressed]} onPress={() => onPress(navigation)} accessibilityRole="button">
              <View style={styles.iconCircle}><Icon size={22} color={colors.maroon} /></View>
              <Txt size={12} weight="semibold" style={styles.cardLabel}>{label}</Txt>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { backgroundColor: colors.maroon, paddingBottom: 20, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  bell: { width: 38, height: 38, borderRadius: 20, backgroundColor: colors.maroonDark, alignItems: "center", justifyContent: "center" },
  body: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 20, gap: 18 },
  map: { height: 150, borderRadius: 12, backgroundColor: colors.surface, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 30 },
  servicesTitle: { textAlign: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: { width: "48%", flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.surface, borderRadius: 10, paddingTop: 18, paddingBottom: 14, paddingHorizontal: 10, minHeight: 118 },
  pressed: { backgroundColor: colors.blush },
  iconCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.blush, alignItems: "center", justifyContent: "center" },
  cardLabel: { textAlign: "center", maxWidth: 120 },
});