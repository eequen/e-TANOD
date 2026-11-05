import React from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Info, MessageSquareText, PhoneCall, Siren, TriangleAlert } from "lucide-react-native";
import { ScreenHeader } from "../components/ScreenHeader";
import { Txt } from "../components/Txt";
import { contactByKey, dial } from "../data/emergencyContacts";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "HelpSupport">;

const HELP_KEYS = ["tabangao-ambulong", "cdrrmo", "bfp", "pnp"];

const TIPS = [
  "To report a casualty, open Report Casualty on the Home screen, pick the disaster type, describe what happened, then send your location and a photo.",
  "Track your submission under Status Tracking — you'll see it move from Submitted to Verified to Resolved.",
  "For census details, household linking, or account recovery, visit the Barangay Hall with your valid ID.",
];

export default function HelpSupportScreen({ navigation }: Props) {
  const contacts = HELP_KEYS.map(contactByKey).filter((contact) => contact !== undefined);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScreenHeader title="Help & support" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.intro}><Info size={16} color={colors.maroon} /><Txt size={11} color={colors.maroonDark} style={styles.introText}>In an emergency, call 911 first — it is free and answered 24/7 from any mobile phone. For barangay concerns, tap any number below to open your dialer.</Txt></View>

        <Pressable accessibilityRole="button" accessibilityLabel="Call 911" style={({ pressed }) => [styles.hero, pressed && styles.pressed]} onPress={() => dial("911")}>
          <View style={styles.heroBadge}><Siren size={24} color={colors.red} /></View>
          <View style={styles.heroText}>
            <Txt size={20} weight="bold" color={colors.white}>911</Txt>
            <Txt size={10} color="#F2D8D4">National Emergency Hotline · 24/7</Txt>
          </View>
          <View style={styles.heroCall}><PhoneCall size={15} color={colors.red} /><Txt size={12} weight="bold" color={colors.red}>Call</Txt></View>
        </Pressable>

        <View style={styles.sectionTitle}><PhoneCall size={18} color={colors.maroon} /><Txt size={15} weight="bold">Barangay & rescue contacts</Txt></View>
        {contacts.map((contact) => {
          const ContactIcon = contact.icon;
          return (
            <View key={contact.key} style={styles.contact}>
              <View style={styles.contactHeader}>
                <View style={styles.contactIcon}><ContactIcon size={18} color={colors.maroon} /></View>
                <View style={styles.contactText}>
                  <Txt size={13} weight="bold">{contact.name}</Txt>
                  {contact.detail ? <Txt size={10} color={colors.muted}>{contact.detail}</Txt> : null}
                </View>
              </View>
              {contact.numbers.map((number, index) => (
                <Pressable
                  key={number}
                  accessibilityRole="button"
                  accessibilityLabel={`Call ${contact.name} at ${number}`}
                  style={({ pressed }) => [styles.numberRow, index === 0 && styles.numberRowFirst, pressed && styles.numberRowPressed]}
                  onPress={() => dial(number)}
                >
                  <PhoneCall size={14} color={colors.maroon} />
                  <Txt size={13} weight="semibold" style={styles.numberText}>{number}</Txt>
                  <View style={styles.callPill}><Txt size={10} weight="bold" color={colors.maroon}>CALL</Txt></View>
                </Pressable>
              ))}
            </View>
          );
        })}

        <View style={styles.sectionTitle}><MessageSquareText size={18} color={colors.maroon} /><Txt size={15} weight="bold">How this app works</Txt></View>
        <View style={styles.tips}>
          {TIPS.map((tip, index) => (
            <View key={tip} style={styles.tip}>
              <View style={styles.tipNumber}><Txt size={11} weight="bold" color={colors.maroon}>{index + 1}</Txt></View>
              <Txt size={11} color={colors.muted} style={styles.tipText}>{tip}</Txt>
            </View>
          ))}
        </View>

        <View style={styles.footer}><TriangleAlert size={14} color={colors.goldBorder} /><Txt size={10} color={colors.muted} style={styles.footerText}>This app supplements — it does not replace — calling 911 or going to the Barangay Hall for official assistance.</Txt></View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  body: { padding: 17, gap: 11 },
  intro: { flexDirection: "row", gap: 8, padding: 11, borderRadius: 9, backgroundColor: colors.blush },
  introText: { flex: 1, lineHeight: 16 },
  hero: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, backgroundColor: colors.red },
  heroBadge: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.white },
  heroText: { flex: 1, gap: 2 },
  heroCall: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, backgroundColor: colors.white },
  pressed: { opacity: 0.85 },
  sectionTitle: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  contact: { borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  contactHeader: { flexDirection: "row", alignItems: "center", gap: 11, padding: 11 },
  contactIcon: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 18, backgroundColor: colors.blush },
  contactText: { flex: 1, gap: 3 },
  numberRow: { flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  numberRowFirst: { borderTopWidth: 0 },
  numberRowPressed: { backgroundColor: colors.blush },
  numberText: { flex: 1 },
  callPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: colors.blush, borderWidth: 1, borderColor: colors.border },
  tips: { gap: 9, padding: 13, borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  tip: { flexDirection: "row", gap: 9, alignItems: "flex-start" },
  tipNumber: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: colors.blush, marginTop: 1 },
  tipText: { flex: 1, lineHeight: 16 },
  footer: { flexDirection: "row", gap: 7, alignItems: "flex-start", padding: 4 },
  footerText: { flex: 1, lineHeight: 15 },
});
