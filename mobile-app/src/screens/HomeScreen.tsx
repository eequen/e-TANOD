import React from "react";

import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import MapView, { Marker, Region } from "react-native-maps";
import {
  Bell,
  BriefcaseMedical,
  CircleCheck,
  House,
  LucideIcon,
  MapPin,
  Search,
  Users,
} from "lucide-react-native";
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { colors, fonts } from "../theme";

type Nav = NativeStackNavigationProp<RootStackParamList>;

interface Service {
  label: string;
  icon: LucideIcon;
  onPress: (navigation: Nav) => void;
}

const SERVICES: Service[] = [
  {
    label: "Report Casualty/Damage",
    icon: House,
    onPress: (nav) => nav.navigate("ReportCasualty"),
  },
  {
    label: "Status Tracking",
    icon: CircleCheck,
    onPress: (nav) => nav.navigate("ReportStatus"),
  },
  {
    label: "Pre-Disaster Toolkit",
    icon: BriefcaseMedical,
    onPress: (nav) => nav.navigate("PreDisasterToolkit"),
  },
  {
    label: "Family Headcount",
    icon: Users,
    onPress: (nav) => nav.navigate("FamilyHeadcount"),
  },
];

const DEFAULT_MAP_REGION: Region = {
  latitude: 13.716877,
  longitude: 121.076546,
  latitudeDelta: 0.012,
  longitudeDelta: 0.012,
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { session } = useAuth();
  const [search, setSearch] = React.useState("");
  const firstName = session?.member?.firstName ?? "Resident";
  const query = search.trim().toLowerCase();
  const visibleServices = SERVICES.filter((service) =>
    service.label.toLowerCase().includes(query),
  );
  const showMap = !query || "resident map".includes(query);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={{ paddingTop: insets.top }}>
        <View style={styles.header}>
          <Svg
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
            viewBox="0 0 400 180"
            preserveAspectRatio="xMidYMid slice"
          >
            <Defs>
              <SvgLinearGradient id="homeHeaderGradient" x1="0%" y1="50%" x2="100%" y2="50%">
                <Stop offset="0%" stopColor={colors.maroonDark} />
                <Stop offset="100%" stopColor={colors.maroon} />
              </SvgLinearGradient>
            </Defs>
            <Rect width="400" height="180" fill="url(#homeHeaderGradient)" />
          </Svg>
          <View style={styles.headerContent}>
            <View style={styles.greeting}>
              <View>
                <Txt size={14} weight="semibold" color={colors.white}>
                  Welcome
                </Txt>
                <Txt size={28} weight="bold" color={colors.white} style={styles.userName}>
                  {firstName}
                </Txt>
              </View>
              <Pressable
                style={styles.bell}
                onPress={() => Alert.alert("Notifications", "No new notifications.")}
                accessibilityRole="button"
                accessibilityLabel="Notifications"
              >
                <Bell size={18} color={colors.white} />
              </Pressable>
            </View>
            <View style={styles.searchBar}>
              <Search size={20} color={colors.muted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="How can we help you?"
                placeholderTextColor={colors.muted}
                style={styles.searchInput}
                returnKeyType="search"
                accessibilityLabel="Search services"
              />
            </View>
          </View>
        </View>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: 24 + 68 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {showMap && (
          <Pressable
            style={styles.mapCard}
            onPress={() => navigation.navigate("ResidentMap")}
            accessibilityRole="button"
            accessibilityLabel="View Resident Map"
          >
            <MapView
              style={styles.map}
              initialRegion={
                session?.household
                  ? {
                      latitude: session.household.latitude,
                      longitude: session.household.longitude,
                      latitudeDelta: 0.008,
                      longitudeDelta: 0.008,
                    }
                  : DEFAULT_MAP_REGION
              }
              scrollEnabled={false}
              zoomEnabled={false}
              pitchEnabled={false}
              rotateEnabled={false}
            >
              {session?.household && (
                <Marker
                  coordinate={{
                    latitude: session.household.latitude,
                    longitude: session.household.longitude,
                  }}
                  title="Your household"
                  pinColor={colors.maroon}
                />
              )}
            </MapView>
            <View style={styles.mapLabel}>
              <MapPin size={15} color={colors.white} />
              <Txt size={12} weight="bold" color={colors.white}>
                View Resident Map
              </Txt>
            </View>
          </Pressable>
        )}

        <View style={styles.servicesSection}>
          <Txt size={20} weight="bold" style={styles.servicesTitle}>
            Services
          </Txt>
          {visibleServices.length > 0 ? (
            <View style={styles.grid}>
              {visibleServices.map(({ label, icon: Icon, onPress }) => (
                <Pressable
                  key={label}
                  style={({ pressed }) => [
                    styles.card,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => onPress(navigation)}
                  accessibilityRole="button"
                >
                  <View style={styles.iconCircle}>
                    <Icon size={22} color={colors.maroon} />
                  </View>
                  <Txt size={12} weight="semibold" style={styles.cardLabel}>
                    {label}
                  </Txt>
                </Pressable>
              ))}
            </View>
          ) : (
            <Txt size={14} color={colors.muted}>
              No services match “{search.trim()}”.
            </Txt>
          )}
        </View>
      </ScrollView>
      <ResidentBottomBar active="Home" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: {
    height: 170,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
    elevation: 5,
  },
  headerContent: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 20,
    justifyContent: "space-between",
  },
  greeting: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  userName: { marginTop: 2, lineHeight: 36 },
  bell: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    paddingHorizontal: 24,
    paddingTop: 14,
    gap: 20,
  },
  searchBar: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 14,
    paddingVertical: 0,
  },
  mapCard: {
    height: 160,
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 3,
  },
  map: { flex: 1 },
  mapLabel: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 10,
    backgroundColor: colors.maroonDark,
  },
  servicesSection: { gap: 12 },
  servicesTitle: { color: colors.text },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: {
    width: "48%",
    flexGrow: 1,
    minHeight: 118,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingTop: 18,
    paddingBottom: 14,
    paddingHorizontal: 10,
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 2,
  },
  pressed: { backgroundColor: colors.surface },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.blush,
    alignItems: "center",
    justifyContent: "center",
  },
  cardLabel: { textAlign: "center", maxWidth: 130 },
});