import React from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { TextInput } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import MapView, { Marker, Region } from "react-native-maps";
import { Bell, BriefcaseMedical, CircleCheck, House, LucideIcon, MapPin, Search, Users } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ResponderIncomingModal } from "../components/ResponderIncomingModal";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { useUnreadBulletins } from "../hooks/useUnreadBulletins";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Nav = NativeStackNavigationProp<RootStackParamList>;
interface Service { label: string; icon: LucideIcon; onPress: (navigation: Nav) => void; }

const SERVICES: Service[] = [
  { label: "Report Casualty/Damage", icon: House, onPress: (nav) => nav.navigate("ReportCasualty") },
  { label: "Status Tracking", icon: CircleCheck, onPress: (nav) => nav.navigate("ReportStatus") },
  { label: "Pre-Disaster Toolkit", icon: BriefcaseMedical, onPress: (nav) => nav.navigate("PreDisasterToolkit") },
  { label: "Family Headcount", icon: Users, onPress: (nav) => nav.navigate("FamilyHeadcount") },
];

const DEFAULT_MAP_REGION: Region = { latitude: 13.716877, longitude: 121.076546, latitudeDelta: 0.012, longitudeDelta: 0.012 };

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { session } = useAuth();
  const [search, setSearch] = React.useState("");
  const firstName = session?.member?.firstName ?? "Resident";
  const unreadBulletins = useUnreadBulletins();
  const visibleServices = SERVICES.filter((service) => service.label.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <View><Txt size={13} color={colors.white}>Welcome,</Txt><Txt size={26} weight="bold" color={colors.white}>{firstName}</Txt></View>
        <Pressable style={styles.bell} onPress={() => navigation.navigate("BroadcastInbox")} accessibilityRole="button" accessibilityLabel={unreadBulletins > 0 ? `Notifications, ${unreadBulletins} unread bulletin${unreadBulletins === 1 ? "" : "s"}` : "Notifications"}>
          <Bell size={18} color={colors.white} />
          {unreadBulletins > 0 && <View style={styles.badge}><Txt size={9} weight="bold" color={colors.white}>{unreadBulletins > 9 ? "9+" : unreadBulletins}</Txt></View>}
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.searchBar}><Search size={17} color={colors.muted} /><TextInput value={search} onChangeText={setSearch} placeholder="How can we help you?" placeholderTextColor={colors.muted} style={styles.searchInput} returnKeyType="search" /></View>
        <Txt size={17} weight="bold" style={styles.servicesTitle}>Services</Txt>
        <View style={styles.grid}>
          {visibleServices.map(({ label, icon: Icon, onPress }) => (
            <Pressable key={label} style={({ pressed }) => [styles.card, pressed && styles.pressed]} onPress={() => onPress(navigation)} accessibilityRole="button">
              <View style={styles.iconCircle}><Icon size={22} color={colors.maroon} /></View>
              <Txt size={12} weight="semibold" style={styles.cardLabel}>{label}</Txt>
            </Pressable>
          ))}
        </View>
        <Pressable style={styles.mapCard} onPress={() => navigation.navigate("ResidentMap")} accessibilityRole="button">
          <MapView style={styles.map} initialRegion={session?.household ? { latitude: session.household.latitude, longitude: session.household.longitude, latitudeDelta: 0.008, longitudeDelta: 0.008 } : DEFAULT_MAP_REGION} scrollEnabled={false} zoomEnabled={false}>
            {session?.household && <Marker coordinate={{ latitude: session.household.latitude, longitude: session.household.longitude }} title="Your household" pinColor={colors.maroon} />}
          </MapView>
          <View style={styles.mapLabel}><MapPin size={15} color={colors.white} /><Txt size={12} weight="bold" color={colors.white}>View Resident Map</Txt></View>
        </Pressable>
      </ScrollView>
      <ResponderIncomingModal />
      <ResidentBottomBar active="Home" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { backgroundColor: colors.maroon, paddingBottom: 18, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  bell: { width: 38, height: 38, borderRadius: 20, backgroundColor: colors.maroonDark, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: -3, right: -3, minWidth: 16, height: 16, paddingHorizontal: 3, borderRadius: 8, backgroundColor: colors.red, alignItems: "center", justifyContent: "center" },
  body: { paddingHorizontal: 17, paddingTop: 15, paddingBottom: 20, gap: 13 },
  searchBar: { minHeight: 45, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border },
  searchInput: { flex: 1, color: colors.text, fontFamily: "Inter_400Regular", fontSize: 12, paddingVertical: 8 },
  mapCard: { height: 190, overflow: "hidden", borderRadius: 12, backgroundColor: colors.surface },
  map: { flex: 1 },
  mapLabel: { position: "absolute", left: 10, right: 10, bottom: 9, minHeight: 37, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 8, backgroundColor: colors.maroon },
  servicesTitle: { textAlign: "center", marginTop: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: { width: "48%", flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.surface, borderRadius: 10, paddingTop: 18, paddingBottom: 14, paddingHorizontal: 10, minHeight: 118 },
  pressed: { backgroundColor: colors.blush },
  iconCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.blush, alignItems: "center", justifyContent: "center" },
  cardLabel: { textAlign: "center", maxWidth: 120 },
});