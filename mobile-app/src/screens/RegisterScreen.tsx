import React, { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { AtSign, Check, Lock, Phone, ShieldCheck, User } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandLogo } from "../components/BrandLogo";
import { Button } from "../components/Button";
import { ErrorBanner } from "../components/ErrorBanner";
import { InputRow } from "../components/InputRow";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { getErrorMessage } from "../services/api";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Register">;
const MIN_PASSWORD_LENGTH = 8;

export default function RegisterScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [document, setDocument] = useState<"privacy" | "terms" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    if (!fullName.trim()) return "Please enter your full name.";
    if (mobile.replace(/\D/g, "").length < 10) return "Please enter a valid mobile number.";
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username.trim())) return "Username must be 3-30 characters using letters, numbers, periods, underscores, or hyphens.";
    if (password.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    if (password !== confirm) return "Passwords do not match.";
    if (!agreed) return "Please agree to the Terms and Privacy Policy.";
    return null;
  };

  const onSubmit = async () => {
    const problem = validate();
    setError(problem);
    if (problem) return;
    setSubmitting(true);
    try {
      await register(fullName.trim(), mobile.trim(), username.trim(), password);
    } catch (cause) {
      setError(getErrorMessage(cause));
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StatusBar style="light" />
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <BrandLogo height={26} style={styles.headerLogo} />
        <Txt size={18} weight="bold" color={colors.white}>Create Your e-TANOD Account</Txt>
        <Txt size={12} color={colors.white} style={styles.headerSubtitle}>Register using details matched to a census record.</Txt>
      </View>
      <ScrollView style={styles.flex} contentContainerStyle={[styles.body, { paddingBottom: 24 + insets.bottom }]} keyboardShouldPersistTaps="handled">
        <Txt size={18} weight="bold">Register Your Account</Txt>
        <Txt size={12} color={colors.muted}>Your name and mobile number are matched against census records; no one-time verification code is sent.</Txt>
        <InputRow label="Name" icon={User} placeholder="Enter your full name" value={fullName} onChangeText={setFullName} autoCapitalize="words" autoComplete="name" />
        <InputRow label="Mobile Number" icon={Phone} placeholder="09XX XXX XXXX" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" autoComplete="tel" />
        <InputRow label="Create Username" icon={AtSign} placeholder="Choose a username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
        <InputRow label="Create Password" icon={Lock} password placeholder="Enter your password" value={password} onChangeText={setPassword} autoCapitalize="none" autoCorrect={false} />
        <InputRow label="Confirm Password" icon={Lock} password placeholder="Confirm your password" value={confirm} onChangeText={setConfirm} autoCapitalize="none" autoCorrect={false} />
        <View style={styles.verifiedCard}>
          <ShieldCheck size={22} color={colors.maroon} />
          <View style={styles.verifiedText}>
            <Txt size={13} weight="bold">Census record match</Txt>
            <Txt size={11} color={colors.muted}>Your household information is linked when your details match barangay census records.</Txt>
          </View>
        </View>
        <View style={styles.terms}>
          <Pressable style={styles.checkboxButton} onPress={() => setAgreed((value) => !value)} accessibilityRole="checkbox" accessibilityState={{ checked: agreed }} accessibilityLabel="Agree to the Terms and Privacy Notice">
            <View style={[styles.checkbox, agreed && styles.checkboxOn]}>{agreed ? <Check size={12} color={colors.maroonDark} strokeWidth={3} /> : null}</View>
          </Pressable>
          <Txt size={11} color={colors.muted}>
            I agree to the{" "}
            <Txt size={11} weight="bold" color={colors.maroon} accessibilityRole="link" onPress={() => setDocument("terms")}>Terms</Txt>
            {" and "}
            <Txt size={11} weight="bold" color={colors.maroon} accessibilityRole="link" onPress={() => setDocument("privacy")}>Privacy Notice</Txt>
          </Txt>
        </View>
        <Modal visible={document !== null} transparent animationType="slide" onRequestClose={() => setDocument(null)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modal}>
              <View style={styles.modalTitle}>
                <Txt size={17} weight="bold">{document === "privacy" ? "Privacy Notice (Demo)" : "Terms of Use (Demo)"}</Txt>
                <Pressable onPress={() => setDocument(null)} accessibilityRole="button" accessibilityLabel="Close">
                  <Txt size={13} weight="bold" color={colors.maroon}>Close</Txt>
                </Pressable>
              </View>
              <ScrollView contentContainerStyle={styles.modalContent}>
                {document === "privacy" ? <>
                  <Txt size={12} weight="bold">Information collected</Txt>
                  <Txt size={12} color={colors.muted}>Registration uses your name and mobile number to match a barangay census record. The app stores your account details, linked household information, reports, and any photo you choose to attach.</Txt>
                  <Txt size={12} weight="bold">How it is used and shared</Txt>
                  <Txt size={12} color={colors.muted}>Information is sent to the e-TANOD reporting server and may be viewed by authorized barangay administrators to review reports and household records. The resident map can show your household location. Live GPS is requested only after you choose the at-scene option for a report or tap the map location button; a location chosen for a report is stored with that report. The map uses OpenStreetMap tiles, which receive requests for the area being viewed. Opening Directions sends your household coordinates to Google Maps.</Txt>
                  <Txt size={12} weight="bold">Storage and choices</Txt>
                  <Txt size={12} color={colors.muted}>On iOS and Android, choosing “Keep me signed in” stores the session in your device’s secure storage. Otherwise, the session stays in memory and ends when the app is closed. In a browser, the session ends when the tab closes and is not saved persistently. Sign out to remove a saved session. This demo does not provide in-app data deletion or a published retention schedule; contact the Barangay Hall for questions or correction requests.</Txt>
                  <Txt size={12} color={colors.muted}>This is a development-stage demo, not a production privacy policy. Do not enter real resident or incident information unless the barangay has approved this system and its data handling.</Txt>
                  <Txt size={12} color={colors.muted}>The provided local setup uses HTTP and is not suitable for real personal data.</Txt>
                </> : <>
                  <Txt size={12} color={colors.muted}>Use this development demo only with information you are authorized to provide. Registration matches your name and mobile number against census records; it does not use a one-time verification code.</Txt>
                  <Txt size={12} color={colors.muted}>Submit accurate incident information for your household. Do not submit another resident’s details or use the system as a substitute for emergency services. The demo does not guarantee delivery, response, or assistance.</Txt>
                  <Txt size={12} color={colors.muted}>The project is not production-ready. Follow the Barangay’s instructions for official reporting and contact the Barangay Hall with questions about these terms.</Txt>
                </>}
              </ScrollView>
            </View>
          </View>
        </Modal>
        <ErrorBanner message={error} />
        <Button label="Create Account" onPress={onSubmit} loading={submitting} />
        <Txt size={12} weight="medium" color={colors.muted} style={styles.center}>
          {"Already have an account?  "}
          <Txt size={12} weight="bold" color={colors.maroon} onPress={() => navigation.navigate("Login")}>Log In</Txt>
        </Txt>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.white },
  header: { backgroundColor: colors.maroon, paddingBottom: 24, paddingHorizontal: 20, gap: 10 },
  headerLogo: { alignSelf: "flex-start" },
  headerSubtitle: { textAlign: "center", alignSelf: "stretch" },
  body: { paddingHorizontal: 20, paddingTop: 20, gap: 16 },
  verifiedCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.blush, borderRadius: 10, padding: 14 },
  verifiedText: { flex: 1, gap: 2 },
  terms: { flexDirection: "row", alignItems: "center", gap: 8 },
  checkboxButton: { padding: 2 },
  checkbox: { width: 16, height: 16, borderRadius: 4, borderWidth: 1.5, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  checkboxOn: { backgroundColor: colors.gold, borderColor: colors.goldBorder },
  center: { textAlign: "center" },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,.45)" },
  modal: { maxHeight: "82%", gap: 14, padding: 20, borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: colors.white },
  modalTitle: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  modalContent: { gap: 10, paddingBottom: 12 },
});