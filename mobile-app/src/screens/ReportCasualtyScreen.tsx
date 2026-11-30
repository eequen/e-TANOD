import React, { useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { CircleCheck, House, MapPin, RefreshCw } from "lucide-react-native";
import type { ComponentType } from "react";
import type { SvgProps } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CollapsingHeader, serviceHeaderDesign, ServiceHeaderContent } from "../components/CollapsingHeader";
import { ErrorBanner } from "../components/ErrorBanner";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { DisasterType, getErrorMessage, isRetryableRequestError, reportsApi, uploadsApi } from "../services/api";
import {
  createReportSubmissionId,
  enqueueOfflineReport,
  isInternetAvailable,
  syncQueuedReports,
} from "../services/offlineReports";
import { fonts } from "../theme";
import FloodIcon from "../assets/icons/icon-flood.svg";
import FireIcon from "../assets/icons/icon-fire.svg";
import TyphoonIcon from "../assets/icons/icon-typhoon.svg";
import LandslideIcon from "../assets/icons/icon-landslide.svg";
import PhotoIcon from "../assets/icons/icon-photo.svg";
import HouseholdLocationIcon from "../assets/icons/reportcasualty/icon_household.svg";
import LiveLocationIcon from "../assets/icons/reportcasualty/icon_livelocation.svg";

type Props = NativeStackScreenProps<RootStackParamList, "ReportCasualty">;
type LocationSource = "household" | "live";
type LiveFix = { latitude: number; longitude: number };

const DISASTERS: { type: DisasterType; icon: ComponentType<SvgProps> }[] = [
  { type: "Flood", icon: FloodIcon },
  { type: "Fire", icon: FireIcon },
  { type: "Typhoon", icon: TyphoonIcon },
  { type: "Landslide", icon: LandslideIcon },
];
const LOCATION_TIMEOUT_MS = 8000;
const GPS_FAILURE = "Couldn't get your GPS location. Try again, or choose My household.";
const ORANGE = "#ff8c00";

const ui = {
  background: "#f5f4f2",
  text: "#262626",
  muted: "#69666a",
  border: "#e4e0dc",
  white: "#ffffff",
  peach: "#fff1df",
  orange: ORANGE,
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
      const payload = {
        accountId: session.accountId,
        householdId: household.householdId,
        clientSubmissionId: createReportSubmissionId(),
        disasterType: disaster,
        description: description.trim(),
        latitude: round6(location.latitude),
        longitude: round6(location.longitude),
      };

      if (Platform.OS !== "web" && !(await isInternetAvailable())) {
        const queued = await enqueueOfflineReport(payload, photo);
        void syncQueuedReports(session.accountId).catch((syncError: unknown) => {
          console.warn("[offline reports] sync could not start", getErrorMessage(syncError));
        });
        navigation.navigate("ReportSubmitted", { queuedId: queued.queueId });
        return;
      }

      let photoUrl: string | null = null;
      try {
        photoUrl = photo
          ? await uploadsApi.photo(photo.uri, photo.mimeType, photo.fileName)
          : null;
        const created = await reportsApi.create({ ...payload, photoUrl });
        navigation.navigate("ReportSubmitted", { reportId: created.reportId });
      } catch (cause) {
        if (Platform.OS !== "web" && isRetryableRequestError(cause)) {
          try {
            const queued = await enqueueOfflineReport({ ...payload, photoUrl }, photo);
            void syncQueuedReports(session.accountId).catch((syncError: unknown) => {
              console.warn("[offline reports] sync could not start", getErrorMessage(syncError));
            });
            navigation.navigate("ReportSubmitted", { queuedId: queued.queueId });
            return;
          } catch (saveError) {
            setError(`The report could not be sent or saved on this device. ${getErrorMessage(saveError)}`);
            return;
          }
        }
        throw cause;
      }
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={0}>
      <CollapsingHeader
        title="Report Casualty"
        onBack={() => navigation.goBack()}
        design={serviceHeaderDesign(160, 20)}
        centerHeaderContent
        contentTopGap={20}
        renderHeaderContent={(progress) => (
          <ServiceHeaderContent
            progress={progress}
            title="Report Casualty"
            subtitle="Help us respond faster. Provide accurate information about the incident."
            onBack={() => navigation.goBack()}
          />
        )}
        contentStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        <ScrollView
          contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
          keyboardShouldPersistTaps="handled"
        >
        {/* Location */}
        <View style={styles.section}>
          <View style={styles.sectionHeading}>
            <Txt size={16} weight="bold" color={ui.text} style={styles.workSansText}>
              Where is the Incident?
            </Txt>
            <Txt size={13} color={ui.muted} style={styles.bodyText}>
              Choose where the incident happened
            </Txt>
          </View>

          <View style={styles.locationGrid}>
            <Pressable
              onPress={() => chooseLocation("household")}
              style={[styles.locCard, locationSource === "household" && styles.cardSelected]}
              accessibilityRole="radio"
              accessibilityState={{ selected: locationSource === "household" }}
            >
              <HouseholdLocationIcon width={40} height={40} />
              <Txt size={14} weight="semibold" color={ui.text} style={[styles.centerText, styles.nunitoSemibold]}>
                My Household
              </Txt>
              <Txt size={11} color={ui.muted} style={[styles.centerText, styles.bodyText]}>
                The incident is at my home
              </Txt>
            </Pressable>

            <Pressable
              onPress={() => chooseLocation("live")}
              style={[styles.locCard, locationSource === "live" && styles.cardSelected]}
              accessibilityRole="radio"
              accessibilityState={{ selected: locationSource === "live" }}
            >
              <LiveLocationIcon width={40} height={40} />
              <Txt size={14} weight="semibold" color={ui.text} style={[styles.centerText, styles.nunitoSemibold]}>
                Live Location
              </Txt>
              <Txt size={11} color={ui.muted} style={[styles.centerText, styles.bodyText]}>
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
        </View>

        {/* Disaster type */}
        <View style={styles.section}>
          <View style={styles.sectionHeading}>
            <Txt size={16} weight="bold" color={ui.text} style={styles.workSansText}>
              Select Disaster Type
            </Txt>
            <Txt size={13} color={ui.muted} style={styles.bodyText}>
              Choose the type of disaster you are reporting
            </Txt>
          </View>
          <View style={styles.disasterGrid}>
            {DISASTERS.map(({ type, icon: Icon }) => {
              const selected = disaster === type;
              return (
                <Pressable
                  key={type}
                  onPress={() => setDisaster(type)}
                  style={[styles.disaster, selected && styles.cardSelected]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <Icon width={26} height={26} />
                  <Txt size={14} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>
                    {type}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Photo */}
        <View style={styles.section}>
          <View style={styles.sectionHeading}>
            <Txt size={16} weight="bold" color={ui.text} style={styles.workSansText}>
              Capture Photo
            </Txt>
            <Txt size={13} color={ui.muted} style={styles.bodyText}>
              Take a photo of your situation
            </Txt>
          </View>
          <Pressable style={styles.photoBox} onPress={() => void takePhoto()} accessibilityRole="button">
            {photo ? (
              <>
                <Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="cover" />
                <Txt size={12} weight="semibold" color={ui.muted} style={styles.nunitoSemibold}>
                  Tap to retake photo
                </Txt>
              </>
            ) : (
              <>
                <PhotoIcon width={36} height={36} />
                <Txt size={14} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>
                  Tap to Take Photo
                </Txt>
              </>
            )}
          </Pressable>
          <Txt size={11} color={ui.muted} style={styles.bodyText}>
            Only attach a photo needed for this report; avoid including bystanders or unnecessary personal details.
          </Txt>
        </View>

        {/* Description */}
        <View style={styles.section}>
          <View style={styles.sectionHeading}>
            <Txt size={16} weight="bold" color={ui.text} style={styles.workSansText}>
              Description
            </Txt>
            <Txt size={13} color={ui.muted} style={styles.bodyText}>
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
        </View>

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
      </CollapsingHeader>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.background },
  workSansText: { fontFamily: fonts.workSansBold },
  bodyText: { fontFamily: fonts.nunitoRegular, lineHeight: 16 },
  nunitoSemibold: { fontFamily: fonts.nunitoSemibold },
  centerText: { textAlign: "center" },
  body: { paddingHorizontal: 20, paddingTop: 20, gap: 22 },
  section: { gap: 10 },
  sectionHeading: { gap: 2 },

  locationGrid: { flexDirection: "row", gap: 12 },
  locCard: {
    flex: 1,
    minHeight: 120,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    paddingHorizontal: 10,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.border,
    borderRadius: 14,
    shadowColor: "#1f140f",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cardSelected: { backgroundColor: ui.peach, borderWidth: 1.5, borderColor: ui.orange },

  locNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.border,
  },
  locNoteText: { flex: 1, lineHeight: 16 },
  locNoteBody: { flex: 1, gap: 2 },
  locNoteLead: { lineHeight: 16 },
  locAddr: { lineHeight: 15 },
  locNoteReady: { backgroundColor: "#e6f3ea", borderColor: ui.green },
  locNoteError: { backgroundColor: ui.peach, borderColor: ui.red },
  retry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.red,
  },

  disasterGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  disaster: {
    width: "48%",
    flexGrow: 1,
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: ui.border,
    backgroundColor: ui.white,
    shadowColor: "#1f140f",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },

  photoBox: {
    minHeight: 130,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: ui.border,
    backgroundColor: ui.white,
  },
  photo: { width: "100%", height: 170, borderRadius: 10 },

  description: {
    minHeight: 120,
    padding: 14,
    borderRadius: 14,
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
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: ui.dark,
  },
  submitDisabled: { opacity: 0.7 },
  pressed: { opacity: 0.82 },
});