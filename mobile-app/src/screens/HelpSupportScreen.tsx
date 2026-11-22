import React from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ChevronLeft,
  Info,
  MessageSquareText,
  PhoneCall,
  Siren,
  TriangleAlert,
} from "lucide-react-native";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { contactByKey, dial } from "../data/emergencyContacts";
import { RootStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "HelpSupport">;

const HELP_KEYS = ["tabangao-ambulong", "cdrrmo", "bfp", "pnp"];

const TIPS = [
  "To report a casualty, open Report Casualty on the Home screen, pick the disaster type, describe what happened, then send your location and a photo.",
  "Track your submission under Status Tracking — you'll see it move from Submitted to Verified to Resolved.",
  "For census details, household linking, or account recovery, visit the Barangay Hall with your valid ID.",
];

const ui = {
  background: "#f5f4f2",
  text: "#262626",
  muted: "#69666a",
  border: "#ddd9d5",
  white: "#ffffff",
  red: "#d9081b",
  dark: "#171719",
};

export default function HelpSupportScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const contacts = HELP_KEYS.map(contactByKey).filter((contact) => contact !== undefined);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <LinearGradient
        colors={["#171719", "#8a260d", "#fe9000", "#ad4804", "#5c0007"]}
        locations={[0, 0.15385, 0.70571, 0.90504, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={[styles.header, { paddingTop: insets.top }]}
      >
        <View style={styles.headerContent}>
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <ChevronLeft size={22} color={ui.white} />
          </Pressable>
          <Txt size={20} weight="bold" color={ui.white} accessibilityRole="header">
            Help & Support
          </Txt>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 32 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.introCard}>
          <View style={styles.introIcon}>
            <Info size={18} color={ui.white} />
          </View>
          <Txt size={14} color={ui.text} style={styles.introText}>
            In an emergency, call 911 first — it is free and answered 24/7 from any mobile phone.
            For barangay concerns, tap any number below to open your dialer.
          </Txt>
        </View>

        <View style={styles.emergencyCard}>
          <View style={styles.emergencyHeader}>
            <View style={styles.emergencyIcon}>
              <Siren size={22} color={ui.white} />
            </View>
            <View style={styles.emergencyText}>
              <Txt size={18} weight="bold" color={ui.white}>911</Txt>
              <Txt size={13} color={ui.white}>National Emergency Hotline</Txt>
              <Txt size={11} color="#d5d3d4">24/7 · Free from any mobile phone</Txt>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Call 911"
            style={({ pressed }) => [styles.emergencyCall, pressed && styles.pressed]}
            onPress={() => dial("911")}
          >
            <PhoneCall size={18} color={ui.white} />
            <Txt size={14} weight="bold" color={ui.white}>Call 911</Txt>
          </Pressable>
        </View>

        <View style={styles.sectionHeader}>
          <PhoneCall size={20} color={ui.red} />
          <Txt size={16} weight="bold" color={ui.text}>
            Barangay & rescue contacts
          </Txt>
        </View>

        {contacts.map((contact) => {
          const ContactIcon = contact.icon;
          return (
            <View key={contact.key} style={styles.contactCard}>
              <View style={styles.contactHeader}>
                <View style={styles.contactIcon}>
                  <ContactIcon size={20} color={ui.white} />
                </View>
                <View style={styles.contactText}>
                  <Txt size={14} weight="semibold" color={ui.text}>
                    {contact.name}
                  </Txt>
                  {contact.detail ? (
                    <Txt size={12} color={ui.muted} style={styles.detailText}>
                      {contact.detail}
                    </Txt>
                  ) : null}
                </View>
              </View>
              {contact.numbers.map((number) => (
                <Pressable
                  key={number}
                  accessibilityRole="button"
                  accessibilityLabel={`Call ${contact.name} at ${number}`}
                  style={({ pressed }) => [styles.numberRow, pressed && styles.rowPressed]}
                  onPress={() => dial(number)}
                >
                  <PhoneCall size={16} color={ui.red} />
                  <Txt size={13} weight="semibold" color={ui.text} style={styles.numberText}>
                    {number}
                  </Txt>
                  <View style={styles.callButton}>
                    <Txt size={12} weight="bold" color={ui.white}>Call</Txt>
                  </View>
                </Pressable>
              ))}
            </View>
          );
        })}

        <View style={styles.sectionHeader}>
          <MessageSquareText size={20} color={ui.red} />
          <Txt size={16} weight="bold" color={ui.text}>
            How this app works
          </Txt>
        </View>
        <View style={styles.tipsCard}>
          {TIPS.map((tip, index) => (
            <View key={tip} style={styles.tipRow}>
              <View style={styles.tipNumber}>
                <Txt size={12} weight="bold" color={ui.white}>{index + 1}</Txt>
              </View>
              <Txt size={13} color={ui.muted} style={styles.tipText}>{tip}</Txt>
            </View>
          ))}
        </View>

        <View style={styles.footerCard}>
          <TriangleAlert size={18} color={ui.red} />
          <Txt size={13} color={ui.muted} style={styles.footerText}>
            This app supplements — it does not replace — calling 911 or going to the Barangay Hall
            for official assistance.
          </Txt>
        </View>
      </ScrollView>

      <View style={{ paddingBottom: Math.max(insets.bottom, 16) - 12 }}>
        <ResidentBottomBar />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: ui.background,
  },
  header: {
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
    zIndex: 1,
    paddingBottom: 12,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 24,
  },
  backButton: {
    width: 40,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    flex: 1,
    zIndex: 0,
  },
  scrollContent: {
    paddingTop: 12,
    paddingHorizontal: 24,
    gap: 16,
  },
  introCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    backgroundColor: ui.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ui.text,
    padding: 16,
    shadowColor: "#1f140f",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 3,
  },
  introIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: ui.dark,
    alignItems: "center",
    justifyContent: "center",
  },
  introText: {
    flex: 1,
    lineHeight: 20,
  },
  emergencyCard: {
    gap: 16,
    padding: 16,
    borderRadius: 16,
    backgroundColor: ui.text,
  },
  emergencyHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  emergencyIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: ui.red,
    alignItems: "center",
    justifyContent: "center",
  },
  emergencyText: {
    flex: 1,
    gap: 2,
  },
  emergencyCall: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    width: "100%",
    height: 52,
    borderRadius: 12,
    backgroundColor: ui.red,
  },
  pressed: {
    opacity: 0.8,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 4,
    marginTop: 4,
  },
  contactCard: {
    borderRadius: 16,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.border,
    overflow: "hidden",
  },
  contactHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
  },
  contactIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: ui.dark,
    alignItems: "center",
    justifyContent: "center",
  },
  contactText: {
    flex: 1,
    gap: 3,
  },
  detailText: {
    lineHeight: 16,
  },
  numberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 58,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: ui.border,
  },
  rowPressed: {
    backgroundColor: ui.background,
  },
  numberText: {
    flex: 1,
  },
  callButton: {
    minWidth: 64,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: ui.red,
  },
  tipsCard: {
    gap: 14,
    padding: 16,
    borderRadius: 16,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.border,
  },
  tipRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  tipNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ui.dark,
    marginTop: 1,
  },
  tipText: {
    flex: 1,
    lineHeight: 19,
  },
  footerCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 16,
    borderRadius: 16,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.border,
  },
  footerText: {
    flex: 1,
    lineHeight: 19,
  },
});
