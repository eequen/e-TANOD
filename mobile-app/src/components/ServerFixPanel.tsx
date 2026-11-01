import React, { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { ChevronDown, ChevronUp, Server, ShieldAlert } from "lucide-react-native";
import { getActiveBaseUrl, saveApiBaseUrl, testApiBaseUrl } from "../services/api";
import { Txt } from "./Txt";
import { colors, fonts } from "../theme";

type Variant = "dark" | "light";

/**
 * Last-resort connectivity fallback shown on Login/Register: lets the resident
 * type the computer's address, verifies it answers /api/health, and saves it as
 * this device's server URL. Collapsed by default so it never clutters the form.
 */
export function ServerFixPanel({ variant = "light" }: { variant?: Variant }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [state, setState] = useState<"idle" | "testing" | "saved" | "failed">("idle");
  const dark = variant === "dark";
  const accent = dark ? colors.gold : colors.maroon;

  const onTest = async () => {
    setState("testing");
    try {
      const ok = await testApiBaseUrl(value);
      if (!ok) {
        setState("failed");
        return;
      }
      await saveApiBaseUrl(value);
      setState("saved");
    } catch {
      setState("failed");
    }
  };

  return (
    <View style={styles.wrap}>
      <Pressable onPress={() => setOpen((currently) => !currently)} accessibilityRole="button" style={styles.linkRow}>
        <Server size={13} color={accent} />
        <Txt size={11} weight="semibold" color={accent}>Having trouble connecting? Set server address</Txt>
        {open ? <ChevronUp size={13} color={accent} /> : <ChevronDown size={13} color={accent} />}
      </Pressable>
      {open ? (
        <View style={[styles.panel, dark ? styles.panelDark : styles.panelLight]}>
          <Txt size={11} color={dark ? colors.white : colors.muted}>
            Enter the computer running the API (the same one Metro runs on), e.g. 192.168.1.17
          </Txt>
          <TextInput
            style={[styles.input, dark ? styles.inputDark : styles.inputLight]}
            value={value}
            onChangeText={(text) => { setValue(text); setState("idle"); }}
            placeholder={getActiveBaseUrl() ?? "http://192.168.1.17:5123"}
            placeholderTextColor={dark ? colors.goldBorder : colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            accessibilityLabel="Server address"
          />
          <Pressable
            onPress={state === "testing" ? undefined : onTest}
            style={[styles.button, state === "testing" && styles.buttonBusy]}
            accessibilityRole="button"
          >
            <Txt size={12} weight="bold" color={colors.white}>{state === "testing" ? "Testing..." : "Test and save"}</Txt>
          </Pressable>
          {state === "saved" ? (
            <Txt size={11} weight="semibold" color={colors.green}>Saved. The app will use this server from now on.</Txt>
          ) : null}
          {state === "failed" ? (
            <View style={styles.failRow}>
              <ShieldAlert size={14} color={colors.maroonDark} />
              <Txt size={11} color={dark ? colors.white : colors.muted} style={styles.failText}>
                Couldn't reach that address. Check the API is running and both devices are on the same WiFi.
              </Txt>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", gap: 8 },
  linkRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 4 },
  panel: { borderRadius: 10, padding: 12, gap: 8, borderWidth: 1 },
  panelDark: { backgroundColor: "rgba(255,255,255,0.08)", borderColor: "rgba(255,255,255,0.25)" },
  panelLight: { backgroundColor: colors.blush, borderColor: colors.border },
  input: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, fontFamily: fonts.regular },
  inputDark: { backgroundColor: "rgba(255,255,255,0.15)", color: colors.white },
  inputLight: { backgroundColor: colors.white, color: colors.text },
  button: { alignItems: "center", paddingVertical: 10, borderRadius: 8, backgroundColor: colors.maroon },
  buttonBusy: { opacity: 0.6 },
  failRow: { flexDirection: "row", gap: 6, alignItems: "flex-start" },
  failText: { flex: 1 },
});
