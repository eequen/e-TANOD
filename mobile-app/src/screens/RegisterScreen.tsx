import React, { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, TextInputProps, View } from "react-native";
import type { ComponentType } from "react";
import type { SvgProps } from "react-native-svg";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Check, Eye, EyeOff } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandLogo } from "../components/BrandLogo";
import { ErrorBanner } from "../components/ErrorBanner";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { getErrorMessage } from "../services/api";
import { colors, fonts } from "../theme";
import NameIcon from "../assets/icons/registration/name.svg";
import MobileNumberIcon from "../assets/icons/registration/mobilenumber.svg";
import UsernameIcon from "../assets/icons/registration/username.svg";
import CreatePasswordIcon from "../assets/icons/registration/createpassword.svg";
import ConfirmPasswordIcon from "../assets/icons/registration/confirmpassword.svg";
import CensusVerifiedIcon from "../assets/icons/registration/censusverified.svg";

type Props = NativeStackScreenProps<RootStackParamList, "Register">;
const MIN_PASSWORD_LENGTH = 8;

const registrationIcons = {
  name: NameIcon,
  mobileNumber: MobileNumberIcon,
  username: UsernameIcon,
  createPassword: CreatePasswordIcon,
  confirmPassword: ConfirmPasswordIcon,
  censusVerified: CensusVerifiedIcon,
};

const ui = {
  background: "#f5f4f2",
  border: "#ddd9d5",
  text: "#262626",
  muted: "#69666a",
  peach: "#fff1df",
};

type RegistrationFieldProps = TextInputProps & {
  label: string;
  icon: ComponentType<SvgProps>;
  password?: boolean;
};

function RegistrationField({ label, icon, password = false, style, ...inputProps }: RegistrationFieldProps) {
  const [visible, setVisible] = useState(false);
  const Icon = icon;

  return (
    <View style={styles.field}>
      <Txt size={12} weight="medium" color={ui.text}>{label}</Txt>
      <View style={styles.inputRow}>
        <View style={styles.fieldIcon}>
          <Icon width={24} height={24} />
        </View>
        <TextInput
          {...inputProps}
          style={[styles.input, style]}
          placeholderTextColor={ui.muted}
          secureTextEntry={password && !visible}
        />
        {password && (
          <Pressable
            onPress={() => setVisible((current) => !current)}
            accessibilityRole="button"
            accessibilityLabel={visible ? "Hide password" : "Show password"}
          >
            {visible ? <EyeOff size={17} color={colors.maroon} /> : <Eye size={17} color={colors.maroon} />}
          </Pressable>
        )}
      </View>
    </View>
  );
}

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
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={0}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.body, { paddingTop: Math.max(24, insets.top + 10), paddingBottom: 24 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <BrandLogo height={90} variant="dark" />
          <Txt size={25} weight="bold" color={ui.text} style={styles.title} accessibilityRole="header">
            Create your Account
          </Txt>
          <Txt size={13} color={ui.muted} style={styles.subtitle}>
            Register using details matched to a census record.
          </Txt>
        </View>
        <View style={styles.form}>
          <RegistrationField label="Name" icon={registrationIcons.name} placeholder="Enter your full name" value={fullName} onChangeText={setFullName} autoCapitalize="words" autoComplete="name" />
          <RegistrationField label="Mobile Number" icon={registrationIcons.mobileNumber} placeholder="09XX XXX XXXX" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" autoComplete="tel" />
          <RegistrationField label="Create Username" icon={registrationIcons.username} placeholder="Choose a username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
          <RegistrationField label="Create Password" icon={registrationIcons.createPassword} password placeholder="Enter your password" value={password} onChangeText={setPassword} autoCapitalize="none" autoCorrect={false} />
          <RegistrationField label="Confirm Password" icon={registrationIcons.confirmPassword} password placeholder="Confirm your password" value={confirm} onChangeText={setConfirm} autoCapitalize="none" autoCorrect={false} />
        </View>
        <View style={styles.verifiedCard}>
          <CensusVerifiedIcon width={30} height={38} />
          <View style={styles.verifiedText}>
            <Txt size={12} weight="bold" color={ui.text}>Census-Verified Account</Txt>
            <Txt size={10} color={ui.text} style={styles.verifiedDescription}>
              Your household information will be matched with barangay census records.
            </Txt>
          </View>
        </View>
        <View style={styles.terms}>
          <Pressable
            style={styles.checkboxButton}
            onPress={() => setAgreed((value) => !value)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agreed }}
            accessibilityLabel="Agree to the Terms and Privacy Policy"
          >
            <View style={styles.checkboxIcon}>
              {agreed && <Check size={16} color={colors.maroon} />}
            </View>
          </Pressable>
          <Txt size={11} color={ui.muted}>
            I agree to the{" "}
            <Txt size={11} weight="bold" color={colors.maroon} accessibilityRole="link" onPress={() => setDocument("terms")}>Terms</Txt>
            {" and "}
            <Txt size={11} weight="bold" color={colors.maroon} accessibilityRole="link" onPress={() => setDocument("privacy")}>Privacy Policy</Txt>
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
        <Pressable
          accessibilityRole="button"
          disabled={submitting}
          onPress={onSubmit}
          style={({ pressed }) => [styles.createAccountButton, pressed && styles.createAccountButtonPressed]}
        >
          {submitting ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Txt size={14} weight="bold" color={colors.white}>Create Account</Txt>
          )}
        </Pressable>
        <Txt size={12} weight="medium" color={ui.muted} style={styles.center}>
          {"Already have an account?  "}
          <Txt size={12} weight="bold" color={colors.maroon} onPress={() => navigation.navigate("Login")}>Log In</Txt>
        </Txt>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: ui.background },
  body: { flexGrow: 1, width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 20, gap: 20 },
  header: { alignItems: "center", gap: 10 },
  title: { fontFamily: fonts.bold, textAlign: "center", lineHeight: 32 },
  subtitle: { textAlign: "center", lineHeight: 19 },
  form: { gap: 14 },
  field: { gap: 6 },
  inputRow: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: ui.border, borderRadius: 10, paddingHorizontal: 12, backgroundColor: colors.white },
  fieldIcon: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  input: { flex: 1, minWidth: 0, paddingVertical: 10, color: ui.text, fontFamily: fonts.regular, fontSize: 13 },
  verifiedCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: ui.peach, borderWidth: 1, borderColor: ui.border, borderRadius: 10, padding: 12 },
  verifiedText: { flex: 1, gap: 2 },
  verifiedDescription: { lineHeight: 14 },
  terms: { flexDirection: "row", alignItems: "center", gap: 8 },
  checkboxButton: { padding: 0 },
  checkboxIcon: { width: 24, height: 24, alignItems: "center", justifyContent: "center", backgroundColor: "transparent", borderWidth: 2, borderColor: colors.maroon, borderRadius: 6 },
  createAccountButton: { height: 52, width: "100%", borderRadius: 12, backgroundColor: "#262626", alignItems: "center", justifyContent: "center" },
  createAccountButtonPressed: { opacity: 0.82 },
  center: { textAlign: "center" },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,.45)" },
  modal: { maxHeight: "82%", gap: 14, padding: 20, borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: colors.white },
  modalTitle: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  modalContent: { gap: 10, paddingBottom: 12 },
});