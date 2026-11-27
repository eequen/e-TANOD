import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronDown, CircleHelp, Info, TriangleAlert } from "lucide-react-native";
import { CollapsingHeader } from "../components/CollapsingHeader";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "HelpSupport">;

const FAQS: { question: string; answer: string }[] = [
  {
    question: "How do I report a casualty?",
    answer:
      "Open Report Casualty on the Home screen, pick the disaster type (Fire, Typhoon, Landslide, or Flood), describe what happened, then send your location and a photo. Add any injuries or people involved so responders get the full picture.",
  },
  {
    question: "How do I track my report?",
    answer:
      "Go to Status Tracking to follow your submission. It moves from Submitted, to Verified once an admin confirms it, to Resolved when it has been addressed. You can also open the report to see its current status and cluster.",
  },
  {
    question: "Why was my report rejected?",
    answer:
      "Reports whose incident location falls outside the Barangay Tabangao Ambulong boundary are rejected automatically. Check the pin on the map and make sure it is inside the barangay, then submit again.",
  },
  {
    question: "What do the priority colors mean?",
    answer:
      "Red is the highest priority, Orange is elevated, and Green is the default. Priority helps admins sort responses — always give accurate details so the report is categorized correctly.",
  },
  {
    question: "How do I link my household or fix my account details?",
    answer:
      "For census details, household linking, or account recovery, visit the Barangay Hall with your valid ID. Staff will verify and update your record.",
  },
  {
    question: "How do I get emergency help fast?",
    answer:
      "In an emergency, call 911 first — it is free and answered 24/7 from any mobile phone. For barangay concerns, use the numbers in the Phonebook tab or visit the Barangay Hall.",
  },
  {
    question: "Does this app send my report to rescuers automatically?",
    answer:
      "No. Reports are recorded for the barangay to review, and broadcasts are read in-app. The app supplements — it does not replace — calling 911 or going to the Barangay Hall for official assistance.",
  },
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
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <CollapsingHeader
      title="Help & Support"
      subtitle="Frequently asked questions"
      onBack={() => navigation.goBack()}
      centerHeaderContent
      contentStyle={{ paddingHorizontal: 24, paddingBottom: 32 + insets.bottom }}
      footer={
        <View style={{ paddingBottom: Math.max(insets.bottom, 16) - 12 }}>
          <ResidentBottomBar />
        </View>
      }
    >
      <View style={styles.introCard}>
        <View style={styles.introIcon}>
          <Info size={18} color={ui.white} />
        </View>
        <Txt size={14} color={ui.text} style={styles.introText}>
          Answers to the most common questions about reporting, tracking, and getting
          help. Tap a question to expand it.
        </Txt>
      </View>

      <View style={styles.sectionHeader}>
        <CircleHelp size={20} color={ui.red} />
        <Txt size={16} weight="bold" color={ui.text}>
          Frequently asked questions
        </Txt>
      </View>

      <View style={styles.faqCard}>
        {FAQS.map((faq, index) => {
          const open = openIndex === index;
          return (
            <View key={faq.question} style={index > 0 ? styles.faqDivider : undefined}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                accessibilityLabel={faq.question}
                style={({ pressed }) => [styles.faqRow, pressed && styles.rowPressed]}
                onPress={() => setOpenIndex(open ? null : index)}
              >
                <Txt size={14} weight="semibold" color={ui.text} style={styles.faqQuestion}>
                  {faq.question}
                </Txt>
                <ChevronDown
                  size={18}
                  color={ui.muted}
                  style={open ? styles.chevronOpen : undefined}
                />
              </Pressable>
              {open ? (
                <Txt size={13} color={ui.muted} style={styles.faqAnswer}>
                  {faq.answer}
                </Txt>
              ) : null}
            </View>
          );
        })}
      </View>

      <View style={styles.footerCard}>
        <TriangleAlert size={18} color={ui.red} />
        <Txt size={13} color={ui.muted} style={styles.footerText}>
          Still need help? Call 911 in an emergency, or visit the Barangay Hall for
          official assistance. This app does not replace emergency hotlines.
        </Txt>
      </View>
    </CollapsingHeader>
  );
}

const styles = StyleSheet.create({
  introCard: {
    marginTop: 16,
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
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 4,
    marginTop: 4,
  },
  faqCard: {
    borderRadius: 16,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.border,
    overflow: "hidden",
  },
  faqDivider: {
    borderTopWidth: 1,
    borderTopColor: ui.border,
  },
  faqRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
  },
  rowPressed: {
    backgroundColor: ui.background,
  },
  faqQuestion: {
    flex: 1,
    lineHeight: 19,
  },
  chevronOpen: {
    transform: [{ rotate: "180deg" }],
  },
  faqAnswer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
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
