import React from "react";
import {
  Image,
  Pressable,
  StyleProp,
  StyleSheet,
  TextInput,
  type ImageSourcePropType,
  View,
  ViewStyle,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { CompositeNavigationProp } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { WebView } from "react-native-webview";
import Animated, {
  DerivedValue,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import { ChevronRight, CloudUpload, MapPin, Megaphone, Search } from "lucide-react-native";
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Rect,
  Stop,
} from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import BrokenHouseIcon from "../assets/icons/homescreen_brokenhouse.svg";
import HeadcountIcon from "../assets/icons/homescreen_headcount.svg";
import StatusTrackIcon from "../assets/icons/homescreen_statustrack.svg";
import ToolkitIcon from "../assets/icons/homescreen_toolkit.svg";
import * as Notifications from "expo-notifications";
import {
  CollapsingHeader,
  CollapsingHeaderDesign,
  SETTINGS_HEADER_DESIGN,
} from "../components/CollapsingHeader";
import { ResponderIncomingModal } from "../components/ResponderIncomingModal";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { useUnreadBulletins } from "../hooks/useUnreadBulletins";
import { RootStackParamList } from "../navigation/types";
import { buildMapHtml, esc, MapPoint } from "../services/mapHtml";
import { pushPayloadOf } from "../services/push";
import { getQueuedReports, subscribeToQueuedReports } from "../services/offlineReports";
import { colors, fonts } from "../theme";
import type { MainTabParamList } from "../navigation/MainTabs";


type Nav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, "Home">,
  NativeStackNavigationProp<RootStackParamList>
>;

const SERVICE_ICONS = {
  report: BrokenHouseIcon,
  headcount: HeadcountIcon,
  status: StatusTrackIcon,
  toolkit: ToolkitIcon,
};

const WARM_CARD_STOPS: GradientStop[] = [
  { offset: "0%", color: "#171719" },
  { offset: "15%", color: "#8A260D" },
  { offset: "71%", color: "#FE9000" },
  { offset: "91%", color: "#ad4804" },
  { offset: "100%", color: "#5c0007" },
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
  icon: React.ComponentType<SvgProps>;
  iconWidth: number;
  iconHeight: number;
  overlayImage?: ImageSourcePropType;
  gradientId: string;
  gradientStops: GradientStop[];
  onPress: (navigation: Nav) => void;
}

// Order and labels match the Figma design (2x2 grid).
const SERVICES: Service[] = [
  {
    label: "Report Casualty",
    icon: SERVICE_ICONS.report,
    iconWidth: 79,
    iconHeight: 70,
    gradientId: "homeReportGradient",
    gradientStops: DARK_CARD_STOPS,
    onPress: (nav) => nav.navigate("ReportCasualty"),
  },
  {
    label: "Track Status",
    icon: SERVICE_ICONS.status,
    iconWidth: 124,
    iconHeight: 35,
    overlayImage: require("../assets/images/services cards overlay/overlay-trackstatus.png"),
    gradientId: "homeStatusGradient",
    gradientStops: WARM_CARD_STOPS,
    onPress: (nav) => nav.navigate("ReportStatus"),
  },
  {
    label: "View Toolkit",
    icon: SERVICE_ICONS.toolkit,
    iconWidth: 120,
    iconHeight: 90,
    overlayImage: require("../assets/images/services cards overlay/overlay-toolkit.jpg"),
    gradientId: "homeToolkitGradient",
    gradientStops: WARM_CARD_STOPS,
    onPress: (nav) => nav.navigate("PreDisasterToolkit"),
  },
  {
    label: "Family Headcount",
    icon: SERVICE_ICONS.headcount,
    iconWidth: 89,
    iconHeight: 80,
    overlayImage: require("../assets/images/services cards overlay/overlay-familyheadcount.png"),
    gradientId: "homeFamilyGradient",
    gradientStops: WARM_CARD_STOPS,
    onPress: (nav) => nav.navigate("FamilyHeadcount"),
  },
];

const DEFAULT_MAP_CENTER = { latitude: 13.716877, longitude: 121.076546 };

const HOME_HEADER_DESIGN: CollapsingHeaderDesign = {
  ...SETTINGS_HEADER_DESIGN,
  gradient: {
    colors: ["rgba(0,0,0,0)", "rgba(0,0,0,0)"],
    locations: [0, 1],
  },
  pageBackground: colors.surface,
  headerPaddingTop: 12,
  headerPaddingBottom: 24,
  expandedHeaderPaddingBottom: 50,
  headerPaddingHorizontal: 24,
  rowMinHeight: 80,
  cornerRadiusExpanded: 24,
  cornerRadiusCollapsed: 24,
  shadowOnCollapse: true,
};

interface GradientStop {
  offset: string;
  color: string;
}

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
        <Txt size={13} color={colors.white} style={styles.headerTextShadow}>
          Welcome,
        </Txt>
      </Animated.View>
      <Animated.View style={nameStyle}>
        <Txt
          size={26}
          weight="bold"
          color={colors.white}
          numberOfLines={1}
          style={styles.headerTextShadow}
        >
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
  const navigation = useNavigation<Nav>();
  const { session } = useAuth();
  const [search, setSearch] = React.useState("");
  const firstName = session?.member?.firstName ?? "Resident";
  const unreadBulletins = useUnreadBulletins();
  const [pendingReportCount, setPendingReportCount] = React.useState(0);

  React.useEffect(() => {
    if (!session) return;
    const refresh = () => {
      void getQueuedReports(session.accountId)
        .then((reports) => setPendingReportCount(reports.length))
        .catch(() => console.warn("[offline reports] pending count unavailable"));
    };
    refresh();
    const subscription = subscribeToQueuedReports(refresh);
    return () => subscription.remove();
  }, [session?.accountId]);

  // Tap a push notification → jump to the bulletin feed or the report it
  // concerns. Covers both a warm tap (listener) and a cold start (last
  // response), deduplicated by notification id and cleared once handled.
  React.useEffect(() => {
    const handled = new Set<string>();
    const open = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const id = response.notification.request.identifier;
      if (handled.has(id)) return;
      handled.add(id);
      Notifications.clearLastNotificationResponseAsync().catch(() => {
        // Best-effort: a stale response would only re-open the same screen.
      });
      const payload = pushPayloadOf(response);
      if (payload?.type === "report" && typeof payload.reportId === "number") {
        navigation.navigate("ReportStatus", { reportId: payload.reportId });
      } else if (payload?.type === "bulletin") {
        navigation.navigate("BroadcastInbox");
      }
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    Notifications.getLastNotificationResponseAsync()
      .then(open)
      .catch(() => {
        // No pending tap.
      });
    return () => subscription.remove();
  }, [navigation]);

  const visibleServices = SERVICES.filter((service) =>
    service.label.toLowerCase().includes(search.trim().toLowerCase()),
  );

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
    return buildMapHtml(center, session?.household ? 15 : 13, points, {
      interactive: false,
    });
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
      >
        {
          
        }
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

        {pendingReportCount > 0 && (
          <Pressable
            style={({ pressed }) => [styles.pendingReportsCard, pressed && styles.pressed]}
            onPress={() => navigation.navigate("PendingReports")}
            accessibilityRole="button"
          >
            <CloudUpload size={20} color={colors.maroon} />
            <View style={styles.pendingReportsText}>
              <Txt size={13} weight="bold" color={colors.text}>
                {pendingReportCount} saved report{pendingReportCount === 1 ? "" : "s"}
              </Txt>
              <Txt size={11} color={colors.muted}>
                Tap to check upload status
              </Txt>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>
        )}

        <Txt size={20} weight="bold" style={styles.servicesTitle}>
          Services
        </Txt>
        <View style={styles.grid}>
          {visibleServices.map(
            ({
              label,
              icon: Icon,
              iconWidth,
              iconHeight,
              overlayImage,
              gradientId,
              gradientStops,
              onPress,
            }) => (
              <Pressable
                key={label}
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                onPress={() => onPress(navigation)}
                accessibilityRole="button"
                accessibilityLabel={label}
              >
                <GradientBackground
                  id={gradientId}
                  stops={gradientStops}
                  style={StyleSheet.absoluteFill}
                />
                {overlayImage ? (
                  <Image
                    source={overlayImage}
                    style={styles.cardOverlay}
                    resizeMode="cover"
                  />
                ) : null}
                <View style={styles.cardArt}>
                  <Icon width={iconWidth} height={iconHeight} />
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

      </CollapsingHeader>

      <ResponderIncomingModal />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  body: { paddingHorizontal: 24, paddingBottom: 110 }, // clears the floating nav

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
  pendingReportsCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 62,
    marginTop: 12,
    paddingHorizontal: 15,
    borderRadius: 14,
    backgroundColor: colors.blush,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pendingReportsText: { flex: 1, gap: 3 },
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
    borderRadius: 100,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    width: "100%",
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 14,
    paddingVertical: 8,
  },
  headerTextShadow: {
    textShadowColor: "rgba(0,0,0,0.8)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  welcomeWrap: { overflow: "hidden" },

  mapCard: {
    height: 225,
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 2,
    marginTop: 16,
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

  servicesTitle: { color: colors.text, marginTop: 8, marginBottom: 8},
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
    rowGap: 12,
    marginBottom: 0,
  },
  card: {
    width: "43%",
    height: 150,
    borderRadius: 25,
    overflow: "hidden",
    padding: 15,
    justifyContent: "space-between",
    borderWidth: 0.3,
    borderColor: "rgba(255,255,255,0.22)",
    shadowColor: colors.maroonDark,
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  cardOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.35,
  },
  cardArt: { flex: 1, alignItems: "center", justifyContent: "space-around" },
  cardLabel: { textAlign: "center", paddingBottom: 10 },
  pressed: { opacity: 0.85 },

  floatingNav: {
  width: 342,
  height: 94,
  alignSelf: "center",
  borderRadius: 100,
  borderWidth: 0,         
  backgroundColor: colors.charcoal,
  overflow: "hidden",
  elevation: 6,              
  shadowColor: "#000",
  shadowOpacity: 0.2,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 4 },
},
});