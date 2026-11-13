import React, { useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Camera, ClipboardList, CircleCheck, Flame, House, LocateFixed, LucideIcon, MapPin, Mountain, RefreshCw, Send, Waves, Wind } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "../components/Button";
import { ErrorBanner } from "../components/ErrorBanner";
import { ScreenHeader } from "../components/ScreenHeader";
import { StepHeading } from "../components/StepHeading";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { DisasterType, getErrorMessage, reportsApi, uploadsApi } from "../services/api";
import { colors, fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ReportCasualty">;
type LocationSource = "household" | "live";
type LiveFix = { latitude: number; longitude: number };

const DISASTERS: { type: DisasterType; icon: LucideIcon }[] = [
  { type: "Fire", icon: Flame }, { type: "Typhoon", icon: Wind }, { type: "Landslide", icon: Mountain }, { type: "Flood", icon: Waves },
];
const LOCATION_TIMEOUT_MS = 8000;
const GPS_FAILURE = "Couldn't get your GPS location. Try again, or choose My household.";

const round6 = (value: number) => Number(value.toFixed(6));

export default function ReportCasualtyScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [locationSource, setLocationSource] = useState<LocationSource | null>(null);
  const [liveFix, setLiveFix] = useState<LiveFix | null>(null);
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

  const chooseFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6 });
    if (!result.canceled) setPhoto(result.assets[0]);
  };

  const pickPhoto = () => Alert.alert("Add Photo", undefined, [
    { text: "Take Photo", onPress: takePhoto },
    { text: "Choose from Gallery", onPress: chooseFromGallery },
    { text: "Cancel", style: "cancel" },
  ]);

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
      <ScreenHeader title="Report Casualty / Damage" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: 24 + insets.bottom }]} keyboardShouldPersistTaps="handled">
        <View style={styles.intro}>
          <ClipboardList size={24} color={colors.maroon} />
          <View style={styles.introText}>
            <Txt size={14} weight="bold">Report a Casualty</Txt>
            <Txt size={11} color={colors.muted}>Help us respond faster. Provide accurate information about the incident.</Txt>
          </View>
        </View>
        <StepHeading step={1} title="Where Is the Incident?" />
        <View style={styles.locationGrid}>
          <Pressable
            onPress={() => chooseLocation("household")}
            style={[styles.locCard, locationSource === "household" && styles.locCardSelected]}
            accessibilityRole="radio"
            accessibilityState={{ selected: locationSource === "household" }}
          >
            <House size={24} color={locationSource === "household" ? colors.maroonDark : colors.maroon} />
            <Txt size={13} weight="bold" color={locationSource === "household" ? colors.maroonDark : colors.text}>My household</Txt>
            <Txt size={10} color={locationSource === "household" ? colors.maroonDark : colors.muted} style={styles.locCardHint}>The incident is at my home — I can be anywhere</Txt>
          </Pressable>
          <Pressable
            onPress={() => chooseLocation("live")}
            style={[styles.locCard, locationSource === "live" && styles.locCardSelected]}
            accessibilityRole="radio"
            accessibilityState={{ selected: locationSource === "live" }}
          >
            <LocateFixed size={24} color={locationSource === "live" ? colors.maroonDark : colors.maroon} />
            <Txt size={13} weight="bold" color={locationSource === "live" ? colors.maroonDark : colors.text}>Live location</Txt>
            <Txt size={10} color={locationSource === "live" ? colors.maroonDark : colors.muted} style={styles.locCardHint}>I'm at the scene right now</Txt>
          </Pressable>
        </View>
        {locationSource === "household" && (
          <View style={styles.locNote}>
            <House size={15} color={colors.maroon} />
            <Txt size={11} color={colors.maroonDark} style={styles.locNoteText}>Reporting at your household address: {session?.household?.address ?? "not linked to a household"}</Txt>
          </View>
        )}
        {locationSource === "live" && (
          locating ? (
            <View style={styles.locNote}>
              <ActivityIndicator size="small" color={colors.maroon} />
              <Txt size={11} color={colors.maroonDark} style={styles.locNoteText}>Getting your GPS location…</Txt>
            </View>
          ) : liveFix ? (
            <View style={[styles.locNote, styles.locNoteReady]}>
              <CircleCheck size={15} color={colors.green} />
              <View style={styles.locNoteBody}>
                <Txt size={11} color={colors.green} style={styles.locNoteLead}>Live location ready — the report will be pinned where you are standing.</Txt>
                <Txt size={10} color={colors.muted} style={styles.locAddr}>Barangay Tabangao Ambulong, Batangas City</Txt>
              </View>
            </View>
          ) : locError ? (
            <View style={[styles.locNote, styles.locNoteError]}>
              <MapPin size={15} color={colors.red} />
              <Txt size={11} color={colors.maroonDark} style={styles.locNoteText}>{locError}</Txt>
              <Pressable onPress={retryLocate} style={styles.retry} accessibilityRole="button">
                <RefreshCw size={13} color={colors.red} />
                <Txt size={11} weight="bold" color={colors.red}>Retry</Txt>
              </Pressable>
            </View>
          ) : null
        )}
        <StepHeading step={2} title="Select Disaster Type" />
        <View style={styles.disasterGrid}>
          {DISASTERS.map(({ type, icon: Icon }) => {
            const selected = disaster === type;
            return (
              <Pressable key={type} onPress={() => setDisaster(type)} style={[styles.disaster, selected && styles.disasterSelected]} accessibilityRole="radio" accessibilityState={{ selected }}>
                <Icon size={26} color={selected ? colors.maroonDark : colors.white} />
                <Txt size={13} weight="semibold" color={selected ? colors.maroonDark : colors.white}>{type}</Txt>
              </Pressable>
            );
          })}
        </View>
        <StepHeading step={3} title="Capture / Upload Photo" />
        <Pressable style={styles.photoBox} onPress={pickPhoto} accessibilityRole="button">
          {photo ? <><Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="cover" /><Txt size={11} weight="medium" color={colors.muted}>Tap to change photo</Txt></> : <><Camera size={26} color={colors.maroon} /><Txt size={11} weight="medium" color={colors.muted} style={styles.photoHint}>Tap to Take Photo or Upload from Gallery</Txt></>}
        </Pressable>
        <Txt size={10} color={colors.muted}>Only attach a photo needed for this report; avoid including bystanders or unnecessary personal details.</Txt>
        <StepHeading step={4} title="Description" />
        <TextInput
          style={styles.description}
          placeholder="Provide details about the casualty and the situation."
          placeholderTextColor={colors.muted}
          value={description}
          onChangeText={setDescription}
          multiline
          textAlignVertical="top"
          maxLength={1000}
        />
        <ErrorBanner message={error} />
        <Button label="Submit Report" variant="dark" onPress={onSubmit} loading={submitting} icon={<Send size={18} color={colors.white} />} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  body: { paddingHorizontal: 20, paddingTop: 20, gap: 18 },
  intro: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.blush, borderRadius: 10, padding: 14 },
  introText: { flex: 1, gap: 2 },
  locationGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  locCard: { width: "48%", flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 16 },
  locCardSelected: { backgroundColor: colors.blush, borderColor: colors.maroon },
  locCardHint: { textAlign: "center", lineHeight: 14 },
  locNote: { flexDirection: "row", alignItems: "center", gap: 8, padding: 11, borderRadius: 9, backgroundColor: colors.blush },
  locNoteText: { flex: 1, lineHeight: 16 },
  locNoteBody: { flex: 1, gap: 3 },
  locNoteLead: { lineHeight: 16 },
  locAddr: { lineHeight: 15 },
  locNoteReady: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.green },
  locNoteError: { borderWidth: 1, borderColor: colors.red },
  retry: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.red },
  disasterGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  disaster: { width: "48%", flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.maroon, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 16 },
  disasterSelected: { backgroundColor: colors.gold },
  photoBox: { alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderStyle: "dashed", borderRadius: 10, paddingVertical: 24, paddingHorizontal: 12, overflow: "hidden" },
  photo: { width: "100%", height: 180, borderRadius: 8 },
  photoHint: { textAlign: "center" },
  description: { backgroundColor: colors.surface, borderRadius: 10, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, minHeight: 96, fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.text },
});
