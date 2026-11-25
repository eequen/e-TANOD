import React from "react";
import {
  Image,
  Pressable,
  StyleProp,
  StyleSheet,
  TextInput,
  View,
  ViewStyle,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { WebView } from "react-native-webview";
import Animated, {
  DerivedValue,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import { ChevronRight, MapPin, Megaphone, Search } from "lucide-react-native";
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Rect,
  SvgUri,
  Stop,
} from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CollapsingHeader, CollapsingHeaderDesign, SETTINGS_HEADER_DESIGN } from "../components/CollapsingHeader";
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

/**
 * Home keeps its photo header: the original translucent maroon tint over
 * homescreenbg.png, sized to the original 200px expanded height (at a 44px
 * status-bar inset) and a compact 108px collapsed row. Centered content mode
 * keeps the greeting/search layout vertically balanced like the original.
 */
const HOME_HEADER_DESIGN: CollapsingHeaderDesign = {
  ...SETTINGS_HEADER_DESIGN,
  gradient: {
    colors: ["rgba(23,23,25,0.35)", "rgba(38,38,38,0.35)"],
    locations: [0, 1],
  },
  pageBackground: colors.surface,
  headerPaddingTop: 12,
  headerPaddingBottom: 16,
  expandedHeaderPaddingBottom: 48,
  headerPaddingHorizontal: 24,
  rowMinHeight: 80,
  cornerRadiusExpanded: 24,
  cornerRadiusCollapsed: 24,
  shadowOnCollapse: true,
};

/**
 * Original photo-header content: "Welcome," + name above the search bar, all
 * inside the header. The greeting fades out and the name / search bar shrink
 * with the collapse progress (ProfileCard pattern), so the header compacts
 * while the sticky search bar stays visible.
 */
function HomeHeaderContent({
  progress,
  name,
  value,
  onChange,
}: {
  progress: DerivedValue<number>;
  name: string;
  value: string;
  onChange: (text: string) => void;
}) {
  const welcomeStyle = useAnimatedStyle(() => ({
    maxHeight: interpolate(progress.value, [0, 0.4], [20, 0], Extrapolation.CLAMP),
    opacity: interpolate(progress.value, [0, 0.4], [1, 0], Extrapolation.CLAMP),
  }));
  const nameStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(progress.value, [0, 1], [1, 0.85], Extrapolation.CLAMP) },
    ],
  }));
  const gapStyle = useAnimatedStyle(() => ({
    height: interpolate(progress.value, [0, 1], [33, 6], Extrapolation.CLAMP),
  }));
  const barStyle = useAnimatedStyle(() => ({
    height: interpolate(progress.value, [0, 1], [48, 40], Extrapolation.CLAMP),
    marginHorizontal: interpolate(progress.value, [0, 1], [0, 10], Extrapolation.CLAMP),
  }));
  const innerStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(progress.value, [0, 1], [1, 0.9], Extrapolation.CLAMP) },
    ],
  }));

  return (
    <View>
      <Animated.View style={[styles.welcomeWrap, welcomeStyle]}>
        <Txt size={13} color={colors.white}>
          Welcome,
        </Txt>
      </Animated.View>
      <Animated.View style={nameStyle}>
        <Txt size={26} weight="bold" color={colors.white} numberOfLines={1}>
          {name}
        </Txt>
      </Animated.View>
      <Animated.View style={gapStyle} />
      <Animated.View style={[styles.searchBar, barStyle]}>
        <Animated.View style={[styles.searchInner, innerStyle]}>
          <Search size={17} color={colors.muted} />
          <TextInput
            value={value}
            onChangeText={onChange}
            placeholder="How can we help you?"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            returnKeyType="search"
            accessibilityLabel="Search services"
          />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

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
      <CollapsingHeader
        title={firstName}
        design={HOME_HEADER_DESIGN}
        centerHeaderContent
        backgroundImage={require("../assets/images/homescreenbg.png")}
        contentGap={20}
        contentTopGap={14}
        contentStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        renderHeaderContent={(progress) => (
          <HomeHeaderContent
            progress={progress}
            name={firstName}
            value={search}
            onChange={setSearch}
          />
        )}
        footer={
          <View
            style={[
              styles.floatingNav,
              { marginBottom: Math.max(insets.bottom, 16) - 12 },
            ]}
          >
            <ResidentBottomBar />
          </View>
        }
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
      </CollapsingHeader>

      <ResponderIncomingModal />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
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
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInner: { flexDirection: "row", alignItems: "center", gap: 12, width: "100%" },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 14,
    paddingVertical: 8,
  },
  body: { paddingHorizontal: 24 },
  welcomeWrap: { overflow: "hidden" },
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
  /**
   * Floating bottom bar: rendered in the header's footer band (so scroll
   * content stops above it and taps always reach it) with the original
   * floating look — 98px rounded pill, maroon shadow, bottom inset applied
   * via marginBottom by the caller.
   */
  floatingNav: {
    height: 98,
    width: "100%",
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