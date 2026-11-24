import React from "react";
import {
  Image,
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
import { WebView } from "react-native-webview";
import { ChevronRight, MapPin, Megaphone, Search } from "lucide-react-native";
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Rect,
  SvgUri,
  Stop,
} from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ResponderIncomingModal } from "../components/ResponderIncomingModal";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { useUnreadBulletins } from "../hooks/useUnreadBulletins";
import { RootStackParamList } from "../navigation/types";
import { buildMapHtml, esc, MapPoint } from "../services/mapHtml";
import { colors, fonts } from "../theme";

type Nav = NativeStackNavigationProp<RootStackParamList>;

const SERVICE_ICONS = {
  report: Image.resolveAssetSource(
    require("../assets/icons/homescreen_brokenhouse.svg"),
  ).uri,
  headcount: Image.resolveAssetSource(
    require("../assets/icons/homescreen_headcount.svg"),
  ).uri,
  status: Image.resolveAssetSource(
    require("../assets/icons/homescreen_statustrack.svg"),
  ).uri,
  toolkit: Image.resolveAssetSource(
    require("../assets/icons/homescreen_toolkit.svg"),
  ).uri,
};

const WARM_CARD_STOPS: GradientStop[] = [
  { offset: "0%", color: "#171719" },
  { offset: "25%", color: "#8A260D" },
  { offset: "85%", color: "#FE9000" },
  { offset: "100%", color: "#D90718" },
];

// Report Casualty card stays dark, per the design.
const DARK_CARD_STOPS: GradientStop[] = [
  { offset: "0%", color: "#171719" },
  { offset: "100%", color: "#2A2A2D" },
];

interface GradientStop {
  offset: string;
  color: string;
}

interface Service {
  label: string;
  iconUri: string;
  iconWidth: number;
  iconHeight: number;
  gradientId: string;
  gradientStops: GradientStop[];
  onPress: (navigation: Nav) => void;
}

const SERVICES: Service[] = [
  {
    label: "Report Casualty/Damage",
    iconUri: SERVICE_ICONS.report,
    iconWidth: 79,
    iconHeight: 70,
    gradientId: "homeReportGradient",
    gradientStops: DARK_CARD_STOPS,
    onPress: (nav) => nav.navigate("ReportCasualty"),
  },
  {
    label: "Status Tracking",
    iconUri: SERVICE_ICONS.status,
    iconWidth: 124,
    iconHeight: 35,
    gradientId: "homeStatusGradient",
    gradientStops: WARM_CARD_STOPS,
    onPress: (nav) => nav.navigate("ReportStatus"),
  },
  {
    label: "Pre-Disaster Toolkit",
    iconUri: SERVICE_ICONS.toolkit,
    iconWidth: 120,
    iconHeight: 90,
    gradientId: "homeToolkitGradient",
    gradientStops: WARM_CARD_STOPS,
    onPress: (nav) => nav.navigate("PreDisasterToolkit"),
  },
  {
    label: "Family Headcount",
    iconUri: SERVICE_ICONS.headcount,
    iconWidth: 89,
    iconHeight: 80,
    gradientId: "homeFamilyGradient",
    gradientStops: WARM_CARD_STOPS,
    onPress: (nav) => nav.navigate("FamilyHeadcount"),
  },
];

const DEFAULT_MAP_CENTER = { latitude: 13.716877, longitude: 121.076546 };

function GradientBackground({
  id,
  stops,
  style,
  opacity = 1,
}: {
  id: string;
  stops: GradientStop[];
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
        <SvgLinearGradient id={id} x1="0%" y1="50%" x2="100%" y2="50%">
          {stops.map((stop) => (
            <Stop
              key={`${id}-${stop.offset}`}
              offset={stop.offset}
              stopColor={stop.color}
              stopOpacity={opacity}
            />
          ))}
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
  const unreadBulletins = useUnreadBulletins();
  const visibleServices = SERVICES.filter((service) =>
    service.label.toLowerCase().includes(search.trim().toLowerCase()),
  );

  // Static Leaflet preview: Expo Go ships an expired Google key, so the native
  // MapView renders black tiles. pointerEvents="none" lets taps fall through
  // to the card's Pressable (which opens the full resident map).
  const previewHtml = React.useMemo(() => {
    const points: MapPoint[] = [];
    if (session?.household) {
      points.push({
        latitude: session.household.latitude,
        longitude: session.household.longitude,
        color: colors.maroon,
        radius: 10,
        title: "Your household",
        detail: esc(session.household.address),
        label: "🏠 Your household",
      });
    }
    const center = session?.household
      ? { latitude: session.household.latitude, longitude: session.household.longitude }
      : DEFAULT_MAP_CENTER;
    return buildMapHtml(center, session?.household ? 15 : 13, points, { interactive: false });
  }, [session?.household]);
  // Stable source identity so typing in the search box never reloads the WebView.
  const previewSource = React.useMemo(() => ({ html: previewHtml }), [previewHtml]);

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
          stops={[
            { offset: "0%", color: colors.maroonDark },
            { offset: "100%", color: colors.maroon },
          ]}
          style={StyleSheet.absoluteFill}
          opacity={0.35}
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
          { paddingBottom: 108 + Math.max(insets.bottom, 16) },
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
          <WebView
            source={previewSource}
            style={styles.map}
            pointerEvents="none"
            javaScriptEnabled
            domStorageEnabled
            originWhitelist={["*"]}
          />
          <View style={styles.mapLabel}>
            <MapPin size={15} color={colors.white} />
            <Txt size={12} weight="bold" color={colors.white}>
              View Resident Map
            </Txt>
          </View>
        </Pressable>

        {/* Barangay bulletins entry */}
        <Pressable
          style={({ pressed }) => [styles.bulletinCard, pressed && styles.pressed]}
          onPress={() => navigation.navigate("BroadcastInbox")}
          accessibilityRole="button"
          accessibilityLabel={
            unreadBulletins > 0
              ? `Barangay bulletins, ${unreadBulletins} unread bulletin${unreadBulletins === 1 ? "" : "s"}`
              : "Barangay bulletins"
          }
        >
          <View style={styles.bulletinIcon}>
            <Megaphone size={22} color={colors.white} />
          </View>
          <View style={styles.bulletinText}>
            <Txt size={14} weight="bold" color={colors.text}>
              Barangay bulletins
            </Txt>
            <Txt size={12} color={colors.muted}>
              View community updates
            </Txt>
          </View>
          {unreadBulletins > 0 && (
            <View style={styles.bulletinBadge}>
              <Txt size={11} weight="bold" color={colors.white}>
                {unreadBulletins > 99 ? "99+" : unreadBulletins}
              </Txt>
            </View>
          )}
          <ChevronRight size={18} color={colors.muted} />
        </Pressable>

        <Txt size={20} weight="bold" style={styles.servicesTitle}>
          Services
        </Txt>
        <View style={styles.grid}>
          {visibleServices.map(
            ({
              label,
              iconUri,
              iconWidth,
              iconHeight,
              gradientId,
              gradientStops,
              onPress,
            }) => (
              <Pressable
                key={label}
                style={({ pressed }) => [
                  styles.card,
                  pressed && styles.pressed,
                ]}
                onPress={() => onPress(navigation)}
                accessibilityRole="button"
                accessibilityLabel={label}
              >
                <GradientBackground
                  id={gradientId}
                  stops={gradientStops}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.cardArt}>
                  <SvgUri
                    uri={iconUri}
                    width={iconWidth}
                    height={iconHeight}
                  />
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
            ),
          )}
        </View>
        {visibleServices.length === 0 && (
          <Txt size={14} color={colors.muted}>
            No services match “{search.trim()}”.
          </Txt>
        )}
      </ScrollView>

      <ResponderIncomingModal />
      <View
        style={[
          styles.floatingNav,
          { bottom: Math.max(insets.bottom, 16) - 12 },
        ]}
      >
        <ResidentBottomBar />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  headerWrap: {
    minHeight: 200,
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
  bulletinCard: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    height: 72,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 2,
    shadowColor: colors.maroonDark,
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  bulletinIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.maroonDark,
    alignItems: "center",
    justifyContent: "center",
  },
  bulletinText: { flex: 1, gap: 2 },
  bulletinBadge: {
    position: "absolute",
    top: -8,
    right: -8,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 5,
    borderRadius: 11,
    backgroundColor: colors.red,
    borderWidth: 2,
    borderColor: colors.surface,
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
  cardLabel: { textAlign: "center" },
  pressed: { opacity: 0.85 },
  floatingNav: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 98,
    maxWidth: 392,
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