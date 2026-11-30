import { useCallback, useState } from "react";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { CommonActions } from "@react-navigation/native";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import * as Location from "expo-location";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LocateFixed, MapPin, Navigation } from "lucide-react-native";
import { CollapsingHeader, PROFILE_HEADER_DESIGN } from "../components/CollapsingHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import type { EmergencyStackParamList } from "../navigation/EmergencyStack";
import { evacuationCentersApi, EvacuationCenter } from "../services/api";
import { colors, fonts } from "../theme";

type Props = NativeStackScreenProps<EmergencyStackParamList, "EvacuationCenters">;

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

function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}

const ui = {
  background: "#f5f4f2",
  text: "#262626",
  muted: "#69666a",
  border: "#ddd9d5",
  white: "#ffffff",
  dark: "#171719",
  teal: "#0f766e",
};

export default function EvacuationCentersScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [centers, setCenters] = useState<EvacuationCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [source, setSource] = useState<"household" | "gps">("household");

  const load = useCallback(async () => {
    let reference: { latitude: number; longitude: number } | undefined;
    let usingGps = false;

    if (source === "gps") {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.granted) {
          const position = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          reference = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          usingGps = true;
        }
      } catch {
        // Permission denied or no GPS fix — fall back to the household below.
      }
    }

    if (!reference && session?.household) {
      reference = {
        latitude: session.household.latitude,
        longitude: session.household.longitude,
      };
    }

    try {
      const data = await evacuationCentersApi.list(reference, 10);
      setCenters(data);
      if (source === "gps" && !usingGps) {
        setNotice("Using household location — live location unavailable.");
      } else if (source === "household" && !session?.household) {
        setNotice("Household location is not linked — showing all centers.");
      } else {
        setNotice(null);
      }
    } catch {
      setNotice("Couldn't load evacuation centers. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [source, session?.household?.householdId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const openMap = () => {
    // ResidentMap is a root-stack route; navigate bubbles up from the nested stack.
    navigation.dispatch(CommonActions.navigate({ name: "ResidentMap" }));
  };

  const navigateTo = (name: string) => {
    void Linking.openURL(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`,
    );
  };

  return (
    <View style={styles.screen}>
      <CollapsingHeader
        eyebrow="STAY SAFE"
        title="Evacuation Centers"
        subtitle="Nearest shelters, sorted by distance"
        onBack={() => navigation.goBack()}
        design={PROFILE_HEADER_DESIGN}
        contentTopGap={12}
        contentStyle={[styles.body, { paddingBottom: 120 + insets.bottom }]}
      >
        <View style={styles.sourceSwitch}>
          <Pressable
            style={({ pressed }) => [styles.sourceOption, source === "household" && styles.sourceOptionOn, pressed && styles.pressed]}
            onPress={() => setSource("household")}
            accessibilityRole="button"
            accessibilityState={{ selected: source === "household" }}
            accessibilityLabel="Rank centers from my household"
          >
            <MapPin size={15} color={source === "household" ? ui.white : ui.muted} />
            <Txt size={12} weight="semibold" color={source === "household" ? ui.white : ui.muted}>
              Household
            </Txt>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.sourceOption, source === "gps" && styles.sourceOptionOn, pressed && styles.pressed]}
            onPress={() => setSource("gps")}
            accessibilityRole="button"
            accessibilityState={{ selected: source === "gps" }}
            accessibilityLabel="Rank centers from my live GPS location"
          >
            <LocateFixed size={15} color={source === "gps" ? ui.white : ui.muted} />
            <Txt size={12} weight="semibold" color={source === "gps" ? ui.white : ui.muted}>
              Live GPS
            </Txt>
          </Pressable>
        </View>
        <Txt size={10} color={colors.muted} style={styles.sourceCaption}>
          {source === "gps" ? "Sorted from your live location" : "Sorted from your household"}
        </Txt>

        <Pressable
          style={({ pressed }) => [styles.openMapButton, pressed && styles.pressed]}
          onPress={openMap}
          accessibilityRole="button"
          accessibilityLabel="Open resident map"
        >
          <MapPin size={17} color={ui.white} />
          <Txt size={13} weight="bold" color={ui.white}>Open map</Txt>
        </Pressable>

        {notice && (
          <View style={styles.notice}>
            <Txt size={11} color={ui.muted}>{notice}</Txt>
          </View>
        )}

        <View style={styles.card}>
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
                  onPress={() => navigateTo(center.name)}
                  accessibilityRole="button"
                >
                  <View style={styles.centerIconBg}>
                    <MapPin size={20} color={ui.teal} />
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
                    onPress={(e) => { e.stopPropagation(); navigateTo(center.name); }}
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
    gap: 14,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  sourceSwitch: {
    height: 40,
    flexDirection: "row",
    padding: 3,
    borderRadius: 100,
    backgroundColor: "#e9e9ea",
  },
  sourceOption: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 100,
  },
  sourceOptionOn: { backgroundColor: colors.maroonDark },
  sourceCaption: { textAlign: "center", marginTop: -6 },
  openMapButton: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 100,
    backgroundColor: colors.maroonDark,
  },
  notice: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#e9e9ea",
    borderWidth: 1,
    borderColor: ui.border,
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
  loading: { alignItems: "center", padding: 16 },
  empty: { alignItems: "center", padding: 16 },
  nunitoSemibold: { fontFamily: fonts.nunitoSemibold },
  bodyText: { fontFamily: fonts.nunitoRegular, lineHeight: 20 },
  pressed: { opacity: 0.85 },
});
