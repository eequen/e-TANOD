import React from "react";
import {
  Alert,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  TextInput,
  View,
  ViewStyle,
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
  gradientId: string;
  gradientColors: [string, string];
  onPress: (navigation: Nav) => void;
}

const SERVICES: Service[] = [
  {
    label: "Report Casualty/Damage",
    icon: House,
    gradientId: "homeReportGradient",
    gradientColors: [colors.maroonDark, colors.maroon],
    onPress: (nav) => nav.navigate("ReportCasualty"),
  },
  {
    label: "Status Tracking",
    icon: CircleCheck,
    gradientId: "homeStatusGradient",
    gradientColors: [colors.green, colors.maroon],
    onPress: (nav) => nav.navigate("ReportStatus"),
  },
  {
    label: "Pre-Disaster Toolkit",
    icon: BriefcaseMedical,
    gradientId: "homeToolkitGradient",
    gradientColors: [colors.pinOrange, colors.maroon],
    onPress: (nav) => nav.navigate("PreDisasterToolkit"),
  },
  {
    label: "Family Headcount",
    icon: Users,
    gradientId: "homeFamilyGradient",
    gradientColors: [colors.pinPink, colors.maroon],
    onPress: (nav) => nav.navigate("FamilyHeadcount"),
  },
];

const DEFAULT_MAP_REGION: Region = {
  latitude: 13.716877,
  longitude: 121.076546,
  latitudeDelta: 0.012,
  longitudeDelta: 0.012,
};

function GradientBackground({
  id,
  gradientColors,
  style,
  opacity = 1,
}: {
  id: string;
  gradientColors: [string, string];
  style: StyleProp<ViewStyle>;
  opacity?: number;
}) {
  return (
    <Svg
      pointerEvents="none"
      style={style}
      viewBox="0 0 400 180"
      preserveAspectRatio="none"
    >
      <Defs>
        <SvgLinearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={gradientColors[0]} stopOpacity={opacity} />
          <Stop offset="100%" stopColor={gradientColors[1]} stopOpacity={opacity} />
        </SvgLinearGradient>
      </Defs>
      <Rect width="400" height="180" fill={`url(#${id})`} />
    </Svg>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { session } = useAuth();
  const [search, setSearch] = React.useState("");
  const firstName = session?.member?.firstName ?? "Resident";
  const visibleServices = SERVICES.filter((service) =>
    service.label.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      <View style={styles.headerWrap}>
        <ImageBackground
          source={require("../assets/images/homescreenbg.png")}
          resizeMode="cover"
          style={StyleSheet.absoluteFill}
        />
        <GradientBackground
          id="homeHeaderGradient"
          gradientColors={[colors.maroonDark, colors.maroon]}
          style={StyleSheet.absoluteFill}
          opacity={0.48}
        />

        <View style={[styles.headerContent, { paddingTop: insets.top + 12 }]}>
          <View style={styles.headerRow}>
            <View>
              <Txt size={13} color={colors.white}>
                Welcome,
              </Txt>
              <Txt size={26} weight="bold" color={colors.white}>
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
            <Search size={17} color={colors.muted} />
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

      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: 92 + Math.max(insets.bottom, 16) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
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

        <Txt size={20} weight="bold" style={styles.servicesTitle}>
          Services
        </Txt>
        <View style={styles.grid}>
          {visibleServices.map(({ label, icon: Icon, gradientId, gradientColors, onPress }) => (
            <Pressable
              key={label}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
              onPress={() => onPress(navigation)}
              accessibilityRole="button"
            >
              <GradientBackground
                id={gradientId}
                gradientColors={gradientColors}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.cardArt}>
                <View style={styles.iconCircle}>
                  <Icon size={28} color={colors.white} />
                </View>
              </View>
              <Txt
                size={12}
                weight="semibold"
                color={colors.white}
                style={styles.cardLabel}
              >
                {label}
              </Txt>
            </Pressable>
          ))}
        </View>
        {visibleServices.length === 0 && (
          <Txt size={14} color={colors.muted}>
            No services match “{search.trim()}”.
          </Txt>
        )}
      </ScrollView>

      <View
        style={[
          styles.floatingNav,
          { bottom: Math.max(insets.bottom, 16) + 8 },
        ]}
      >
        <ResidentBottomBar active="Home" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  headerWrap: {
    height: 200,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
    shadowColor: colors.maroonDark,
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  headerContent: { flex: 1, paddingHorizontal: 24 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bell: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  searchBar: {
    position: "absolute",
    left: 24,
    right: 24,
    bottom: 16,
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
    paddingVertical: 8,
  },
  body: { paddingHorizontal: 24, paddingTop: 14, gap: 20 },
  mapCard: {
    height: 150,
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 2,
  },
  map: { flex: 1 },
  mapLabel: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    height: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    backgroundColor: colors.maroonDark,
  },
  servicesTitle: { color: colors.text, marginBottom: -8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: {
    width: "48%",
    flexGrow: 1,
    minHeight: 140,
    borderRadius: 16,
    overflow: "hidden",
    padding: 16,
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    shadowColor: colors.maroonDark,
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  cardArt: { flex: 1, alignItems: "center", justifyContent: "center" },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  cardLabel: { textAlign: "center" },
  pressed: { opacity: 0.85 },
  floatingNav: {
    position: "absolute",
    left: 24,
    right: 24,
    height: 68,
    maxWidth: 360,
    alignSelf: "center",
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: colors.maroonDark,
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
});