import React, { useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Camera, ClipboardList, Flame, LucideIcon, Mountain, Send, Waves, Wind } from "lucide-react-native";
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
const DISASTERS: { type: DisasterType; icon: LucideIcon }[] = [
  { type: "Fire", icon: Flame }, { type: "Typhoon", icon: Wind }, { type: "Landslide", icon: Mountain }, { type: "Flood", icon: Waves },
];
const LOCATION_TIMEOUT_MS = 8000;

async function getReportLocation(fallback?: { latitude: number; longitude: number }) {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status === "granted") {
      const position = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), LOCATION_TIMEOUT_MS)),
      ]);
      if (position) return { latitude: position.coords.latitude, longitude: position.coords.longitude };
    }
  } catch {
    return fallback ?? null;
  }
  return fallback ?? null;
}

const round6 = (value: number) => Number(value.toFixed(6));

export default function ReportCasualtyScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [disaster, setDisaster] = useState<DisasterType | null>(null);
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Camera access needed", "Allow camera access in Settings to take a photo.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.6 });
    if (!result.canceled) setPhoto(result.assets[0]);
  };

  const chooseFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.6 });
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
    if (!disaster) { setError("Please select a disaster type."); return; }
    if (!description.trim()) { setError("Please describe the casualty and the situation."); return; }

    setError(null);
    setSubmitting(true);
    try {
      const household = session.household;
      const location = await getReportLocation({ latitude: household.latitude, longitude: household.longitude });
      if (!location) throw new Error("We couldn't determine the incident location.");
      const photoUrl = photo ? await uploadsApi.photo(photo.uri, photo.mimeType, photo.fileName) : null;
      await reportsApi.create({
        accountId: session.accountId,
        householdId: household.householdId,
        disasterType: disaster,
        description: description.trim(),
        latitude: round6(location.latitude),
        longitude: round6(location.longitude),
        photoUrl,
      });
      Alert.alert("Report submitted", "Barangay officials have received your report.", [{ text: "OK", onPress: () => navigation.goBack() }]);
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
        <StepHeading step={1} title="Select Disaster Type" />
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
        <StepHeading step={2} title="Capture / Upload Photo" />
        <Pressable style={styles.photoBox} onPress={pickPhoto} accessibilityRole="button">
          {photo ? <><Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="cover" /><Txt size={11} weight="medium" color={colors.muted}>Tap to change photo</Txt></> : <><Camera size={26} color={colors.maroon} /><Txt size={11} weight="medium" color={colors.muted} style={styles.photoHint}>Tap to Take Photo or Upload from Gallery</Txt></>}
        </Pressable>
        <StepHeading step={3} title="Description" />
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
  disasterGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  disaster: { width: "48%", flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.maroon, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 16 },
  disasterSelected: { backgroundColor: colors.gold },
  photoBox: { alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderStyle: "dashed", borderRadius: 10, paddingVertical: 24, paddingHorizontal: 12, overflow: "hidden" },
  photo: { width: "100%", height: 180, borderRadius: 8 },
  photoHint: { textAlign: "center" },
  description: { backgroundColor: colors.surface, borderRadius: 10, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, minHeight: 96, fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.text },
});