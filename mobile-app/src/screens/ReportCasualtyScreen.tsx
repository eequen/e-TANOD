import React, { useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { CircleCheck, House, LocateFixed, MapPin, RefreshCw, Waves } from "lucide-react-native";
import { SvgUri } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ErrorBanner } from "../components/ErrorBanner";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { DisasterType, getErrorMessage, reportsApi, uploadsApi } from "../services/api";
import { fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ReportCasualty">;
type LocationSource = "household" | "live";
type LiveFix = { latitude: number; longitude: number };

const DISASTERS: { type: DisasterType; icon: number | null }[] = [
  { type: "Fire", icon: require("../assets/icons/icon-fire.svg") },
  { type: "Typhoon", icon: require("../assets/icons/icon-typhoon.svg") },
  { type: "Landslide", icon: require("../assets/icons/icon-landslide.svg") },
  { type: "Flood", icon: null },
];
const photoIcon = require("../assets/icons/icon-photo.svg");
const LOCATION_TIMEOUT_MS = 8000;
const GPS_FAILURE = "Couldn't get your GPS location. Try again, or choose My household.";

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
  green: "#2d6a3a",
  iconGray: "#4B4B4B",
};

const round6 = (value: number) => Number(value.toFixed(6));

/** Best-effort reverse geocode to name the place/barangay at the fix. Null when unavailable. */
async function reversePlaceLabel(fix: LiveFix): Promise<string | null> {
  try {
    const [address] = await Location.reverseGeocodeAsync(fix);
    if (!address) return null;
    const place = address.district ?? address.subregion ?? address.city ?? address.name;
    if (!place) return null;
    const locality = address.city ?? address.region;
    return locality && locality.toLowerCase() !== place.toLowerCase()
      ? `${place}, ${locality}`
      : place;
  } catch {
    return null;
  }
}

export default function ReportCasualtyScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [locationSource, setLocationSource] = useState<LocationSource | null>(null);
  const [liveFix, setLiveFix] = useState<LiveFix | null>(null);
  const [livePlace, setLivePlace] = useState<string | null>(null);
  const placeRun = useRef(0);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const locateRun = useRef<Promise<LiveFix | null> | null>(null);
  const [disaster, setDisaster] = useState<DisasterType | null>(null);
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const startLocating = (): Promise<LiveFix | null> => {
    if (locateRun.current) return locateRun.current;
    setLocating(true);
    setLocError(null);
    setLivePlace(null);
    const placeId = ++placeRun.current;
    const run = (async (): Promise<LiveFix | null> => {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== "granted") {
          setLocError("Location permission is off. Allow it in Settings, or choose My household.");
          return null;
        }
        const position = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), LOCATION_TIMEOUT_MS)),
        ]);
        if (!position) {
          setLocError(GPS_FAILURE);
          return null;
        }
        const fix = { latitude: position.coords.latitude, longitude: position.coords.longitude };
        setLiveFix(fix);
        void reversePlaceLabel(fix).then((label) => {
          if (label && placeRun.current === placeId) setLivePlace(label);
        });
        return fix;
      } catch {
        setLocError(GPS_FAILURE);
        return null;
      } finally {
        setLocating(false);
      }
    })();
    locateRun.current = run;
    return run;
  };

  const chooseLocation = (source: LocationSource) => {
    setLocationSource(source);
    if (source === "live" && !liveFix && !locating) {
      locateRun.current = null;
      void startLocating();
    }
  };

  const retryLocate = () => {
    locateRun.current = null;
    setLiveFix(null);
    void startLocating();
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Camera access needed", "Allow camera access in Settings to take a photo.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.6 });
    if (!result.canceled) setPhoto(result.assets[0]);
  };

  const pickPhoto = () => void takePhoto();

  const onSubmit = async () => {
    if (!session?.member || !session.household) {
      setError("Your account isn't linked to a household, so a report can't be filed.");
      return;
    }
    if (!locationSource) { setError("Choose where the incident is: your household or your live location."); return; }
    if (!disaster) { setError("Please select a disaster type."); return; }
    if (!description.trim()) { setError("Please describe the casualty and the situation."); return; }

    setError(null);
    setSubmitting(true);
    try {
      const household = session.household;
      let location: LiveFix;
      if (locationSource === "household") {
        // Report from anywhere using the registered household coordinates.
        location = { latitude: household.latitude, longitude: household.longitude };
      } else {
        let fix = liveFix;
        if (!fix && locateRun.current) fix = await locateRun.current;
        if (!fix) {
          locateRun.current = null;
          fix = await startLocating();
        }
        if (!fix) {
          setError("We couldn't get your live location. Check location access, or report using your household location instead.");
          return;
        }
        location = fix;
      }
      const photoUrl = photo ? await uploadsApi.photo(photo.uri, photo.mimeType, photo.fileName) : null;
      const created = await reportsApi.create({
        accountId: session.accountId,
        householdId: household.householdId,
        disasterType: disaster,
        description: description.trim(),
        latitude: round6(location.latitude),
        longitude: round6(location.longitude),
        photoUrl,
      });
      navigation.replace("ReportSubmitted", { reportId: created.reportId });
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StatusBar style="light" />
      <View style={styles.headerShadow}>
        <View style={[styles.header, { minHeight: 160 + insets.top, paddingTop: insets.top }]}>
          <LinearGradient
            colors={["#171719", "#8a260d", "#fe9000", "#ad4804", "#5c0007"]}
            locations={[0, 0.15385, 0.70571, 0.90504, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.headerContent}>
            <Pressable
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            >
              <Txt size={28} color={ui.white} style={styles.backArrow}>←</Txt>
            </Pressable>
            <View style={styles.headerText}>
              <Txt
                size={24}
                weight="bold"
                color={ui.white}
                accessibilityRole="header"
                style={styles.workSansText}
              >
                Report Casualty
              </Txt>
              <Txt size={13} color={ui.white} style={styles.bodyText}>
                Help us respond faster. Provide accurate information about the incident.
              </Txt>
            </View>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: 24 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.sectionHeading}>
          <Txt size={18} weight="bold" color={ui.text} style={styles.workSansText}>
            Where Is the Incident?
          </Txt>
          <Txt size={14} color={ui.muted} style={styles.bodyText}>
            Choose where the incident happened
          </Txt>
        </View>
        <View style={styles.locationGrid}>
          <Pressable
            onPress={() => chooseLocation("household")}
            style={[styles.locCard, locationSource === "household" && styles.locCardSelected]}
            accessibilityRole="radio"
            accessibilityState={{ selected: locationSource === "household" }}
          >
            <House size={24} color={ui.iconGray} />
            <Txt size={14} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>
              My household
            </Txt>
            <Txt size={12} color={ui.muted} style={[styles.locCardHint, styles.bodyText]}>
              The incident is at my home — I can be anywhere
            </Txt>
          </Pressable>
          <Pressable
            onPress={() => chooseLocation("live")}
            style={[styles.locCard, locationSource === "live" && styles.locCardSelected]}
            accessibilityRole="radio"
            accessibilityState={{ selected: locationSource === "live" }}
          >
            <View style={styles.liveLocationIcon}>
              <LocateFixed size={24} color={ui.iconGray} />
            </View>
            <Txt size={14} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>
              Live location
            </Txt>
            <Txt size={12} color={ui.muted} style={[styles.locCardHint, styles.bodyText]}>
              I'm at the scene right now
            </Txt>
          </Pressable>
        </View>
        {locationSource === "household" && (
          <View style={styles.locNote}>
            <House size={15} color={ui.red} />
            <Txt size={12} color={ui.text} style={[styles.locNoteText, styles.bodyText]}>
              Reporting at your household address: {session?.household?.address ?? "not linked to a household"}
            </Txt>
          </View>
        )}
        {locationSource === "live" && (
          locating ? (
            <View style={styles.locNote}>
              <ActivityIndicator size="small" color={ui.red} />
              <Txt size={12} color={ui.text} style={[styles.locNoteText, styles.bodyText]}>
                Getting your GPS location…
              </Txt>
            </View>
          ) : liveFix ? (
            <View style={[styles.locNote, styles.locNoteReady]}>
              <CircleCheck size={15} color={ui.green} />
              <View style={styles.locNoteBody}>
                <Txt size={12} color={ui.green} style={[styles.locNoteLead, styles.bodyText]}>
                  LIVE LOCATION READY — YOU ARE AT
                </Txt>
                <Txt size={11} color={ui.muted} style={[styles.locAddr, styles.bodyText]}>
                  {livePlace ?? `${round6(liveFix.latitude)}, ${round6(liveFix.longitude)}`}
                </Txt>
              </View>
            </View>
          ) : locError ? (
            <View style={[styles.locNote, styles.locNoteError]}>
              <MapPin size={15} color={ui.red} />
              <Txt size={12} color={ui.text} style={[styles.locNoteText, styles.bodyText]}>
                {locError}
              </Txt>
              <Pressable onPress={retryLocate} style={styles.retry} accessibilityRole="button">
                <RefreshCw size={13} color={ui.red} />
                <Txt size={12} weight="semibold" color={ui.red} style={styles.nunitoSemibold}>
                  Retry
                </Txt>
              </Pressable>
            </View>
          ) : null
        )}

        <View style={styles.sectionHeading}>
          <Txt size={18} weight="bold" color={ui.text} style={styles.workSansText}>
            Select Disaster Type
          </Txt>
          <Txt size={14} color={ui.muted} style={styles.bodyText}>
            Choose the type of disaster you are reporting
          </Txt>
        </View>
        <View style={styles.disasterGrid}>
          {DISASTERS.map(({ type, icon }) => {
            const selected = disaster === type;
            return (
              <Pressable
                key={type}
                onPress={() => setDisaster(type)}
                style={[styles.disaster, selected && styles.disasterSelected]}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                {icon ? (
                  <SvgUri uri={Image.resolveAssetSource(icon).uri} width={32} height={32} />
                ) : (
                  <Waves size={32} color={ui.iconGray} />
                )}
                <Txt size={14} weight="semibold" color={ui.text} style={[styles.disasterLabel, styles.nunitoSemibold]}>
                  {type}
                </Txt>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.sectionHeading}>
          <Txt size={18} weight="bold" color={ui.text} style={styles.workSansText}>
            Capture Photo
          </Txt>
          <Txt size={14} color={ui.muted} style={styles.bodyText}>
            Take a photo of your situation
          </Txt>
        </View>
        <Pressable style={styles.photoBox} onPress={pickPhoto} accessibilityRole="button">
          {photo ? (
            <>
              <Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="cover" />
              <Txt size={13} weight="semibold" color={ui.muted} style={styles.nunitoSemibold}>
                Tap to retake photo
              </Txt>
            </>
          ) : (
            <>
              <SvgUri uri={Image.resolveAssetSource(photoIcon).uri} width={40} height={40} />
              <Txt size={14} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>
                Tap to Take Photo
              </Txt>
            </>
          )}
        </Pressable>
        <Txt size={11} color={ui.muted} style={styles.bodyText}>
          Only attach a photo needed for this report; avoid including bystanders or unnecessary personal details.
        </Txt>

        <View style={styles.sectionHeading}>
          <Txt size={18} weight="bold" color={ui.text} style={styles.workSansText}>
            Description
          </Txt>
          <Txt size={14} color={ui.muted} style={styles.bodyText}>
            Provide details about the casualty and the situation
          </Txt>
        </View>
        <TextInput
          style={styles.description}
          placeholder="Type here"
          placeholderTextColor={ui.muted}
          value={description}
          onChangeText={setDescription}
          multiline
          textAlignVertical="top"
          maxLength={1000}
        />
        <ErrorBanner message={error} />
        <Pressable
          onPress={onSubmit}
          disabled={submitting}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.submitButton,
            submitting && styles.submitDisabled,
            pressed && !submitting && styles.pressed,
          ]}
        >
          {submitting ? (
            <ActivityIndicator size="small" color={ui.white} />
          ) : (
            <Txt size={16} weight="bold" color={ui.white} style={styles.workSansText}>
              Submit
            </Txt>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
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
    justifyContent: "center",
    paddingHorizontal: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
  },
  headerContent: { flexDirection: "row", alignItems: "center", gap: 14 },
  backButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  backArrow: { lineHeight: 32, marginTop: -3 },
  headerText: { flex: 1, gap: 4 },
  workSansText: { fontFamily: fonts.workSansBold },
  bodyText: { fontFamily: fonts.nunitoRegular, lineHeight: 20 },
  nunitoSemibold: { fontFamily: fonts.nunitoSemibold },
  body: { paddingHorizontal: 20, paddingTop: 20, gap: 16 },
  sectionHeading: { gap: 3 },
  locationGrid: { flexDirection: "row", gap: 12 },
  locCard: {
    flex: 1,
    minHeight: 152,
    alignItems: "flex-start",
    justifyContent: "center",
    gap: 9,
    padding: 16,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.border,
    borderRadius: 16,
    shadowColor: "#1f140f",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  locCardSelected: { backgroundColor: ui.peach, borderWidth: 1.5, borderColor: ui.orange },
  locCardHint: { lineHeight: 17 },
  liveLocationIcon: { marginTop: -2 },
  locNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.border,
  },
  locNoteText: { flex: 1, lineHeight: 18 },
  locNoteBody: { flex: 1, gap: 3 },
  locNoteLead: { lineHeight: 18 },
  locAddr: { lineHeight: 16 },
  locNoteReady: { backgroundColor: "#e6f3ea", borderColor: ui.green },
  locNoteError: { backgroundColor: ui.peach, borderColor: ui.red },
  retry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.red,
  },
  disasterGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  disaster: {
    width: "48%",
    flexGrow: 1,
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ui.border,
    backgroundColor: ui.white,
    shadowColor: "#1f140f",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  disasterSelected: { backgroundColor: ui.peach, borderWidth: 1.5, borderColor: ui.orange },
  disasterLabel: { flex: 1, color: ui.text },
  photoBox: {
    minHeight: 150,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ui.border,
    backgroundColor: ui.white,
  },
  photo: { width: "100%", height: 180, borderRadius: 12 },
  description: {
    minHeight: 140,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ui.border,
    backgroundColor: ui.white,
    fontFamily: fonts.nunitoRegular,
    fontSize: 14,
    lineHeight: 20,
    color: ui.text,
  },
  submitButton: {
    width: "100%",
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: ui.dark,
  },
  submitDisabled: { opacity: 0.7 },
  pressed: { opacity: 0.82 },
});
