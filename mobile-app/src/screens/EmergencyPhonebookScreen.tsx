import React, { useMemo, useState } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Ambulance, Droplet, Flame, Hospital, Landmark, LucideIcon, PhoneCall, Search, Shield, ShieldAlert, Siren, Zap } from "lucide-react-native";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { colors, fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "EmergencyPhonebook">;

type Contact = {
  key: string;
  name: string;
  detail?: string;
  icon: LucideIcon;
  numbers: string[];
};

type Category = {
  key: string;
  label: string;
  icon: LucideIcon;
  contacts: Contact[];
};

// Public numbers from the Batangas City Government emergency directory
// (batangascity.gov.ph, updated 19 May 2026) and the public barangay
// officials listing. Landlines are shown with the 043 area code.
const CATEGORIES: Category[] = [
  {
    key: "barangay",
    label: "Barangay & city government",
    icon: Landmark,
    contacts: [
      {
        key: "tabangao-ambulong",
        name: "Barangay Tabangao Ambulong",
        detail: "Punong Barangay Manolo V. Macatangay • Barangay Hall",
        icon: Landmark,
        numbers: ["0917-877-6619", "043-402-1880"],
      },
      {
        key: "mayors-action-center",
        name: "Mayor's Action Center",
        detail: "Batangas City Hall desk",
        icon: Landmark,
        numbers: ["043-723-1511"],
      },
    ],
  },
  {
    key: "rescue",
    label: "Rescue & security",
    icon: Shield,
    contacts: [
      {
        key: "bfp",
        name: "Batangas City Fire Station",
        detail: "BFP • fire and rescue",
        icon: Flame,
        numbers: ["043-425-7163", "0915-602-1984"],
      },
      {
        key: "pnp",
        name: "Batangas Component Police Station",
        detail: "PNP • police assistance",
        icon: Shield,
        numbers: ["043-723-2030", "0916-429-1515", "0999-694-6805"],
      },
      {
        key: "cdrrmo",
        name: "CDRRMO Batangas City",
        detail: "City Disaster Risk Reduction & Management Office • 24/7",
        icon: Siren,
        numbers: ["0999-222-6626", "043-702-3902"],
      },
    ],
  },
  {
    key: "hospitals",
    label: "Hospitals & medical",
    icon: Ambulance,
    contacts: [
      { key: "bmc", name: "Batangas Medical Center", detail: "Public hospital", icon: Hospital, numbers: ["043-723-0911"] },
      { key: "stpatriks", name: "St. Patrick's Hospital & Medical Center", icon: Hospital, numbers: ["043-723-1605"] },
      { key: "nazareth", name: "Jesus of Nazareth Hospital", icon: Hospital, numbers: ["043-723-4144"] },
      { key: "goldengate", name: "Golden Gate General Hospital", icon: Hospital, numbers: ["043-723-2508"] },
      { key: "bhsmc", name: "Batangas Healthcare Specialists Medical Center", icon: Hospital, numbers: ["043-403-8642"] },
      { key: "uscdl", name: "United Doctors of St. Camillus de Lellis Hospital", icon: Hospital, numbers: ["0918-994-2074"] },
    ],
  },
  {
    key: "utilities",
    label: "Utilities",
    icon: Zap,
    contacts: [
      { key: "meralco", name: "MERALCO Batangas City", detail: "power outages and line hazards", icon: Zap, numbers: ["16211", "1622-2874"] },
      { key: "npc", name: "NPC National Highway", detail: "transmission line concerns", icon: Zap, numbers: ["043-300-3592"] },
      { key: "primewater", name: "PrimeWater Batangas City", detail: "water service", icon: Droplet, numbers: ["0949-414-2633", "043-980-6928"] },
    ],
  },
];

const dial = (display: string) => {
  const url = `tel:${display.replace(/[^0-9+]/g, "")}`;
  Linking.openURL(url).catch(() =>
    Alert.alert("Call this number", `${display}\n\nYour device could not open the dialer. Please call this number manually.`)
  );
};

export default function EmergencyPhonebookScreen(_props: Props) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();

  const visible = useMemo(
    () =>
      CATEGORIES.map((category) => ({
        ...category,
        contacts: category.contacts.filter((contact) => {
          if (!query) return true;
          const haystack = [category.label, contact.name, contact.detail ?? "", ...contact.numbers].join(" ").toLowerCase();
          return haystack.includes(query);
        }),
      })).filter((category) => category.contacts.length > 0),
    [query]
  );

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Txt size={12} color={colors.white}>Emergency resources</Txt>
        <Txt size={25} weight="bold" color={colors.white}>Phonebook</Txt>
        <View style={styles.search}><Search size={17} color={colors.white} /><TextInput value={search} onChangeText={setSearch} placeholder="Search for a contact or number" placeholderTextColor="#F2D8D4" style={styles.searchInput} /></View>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroBadge}><Siren size={26} color={colors.red} /></View>
            <View style={styles.heroText}>
              <Txt size={26} weight="bold" color={colors.white}>911</Txt>
              <Txt size={12} weight="semibold" color={colors.white}>National Emergency Hotline</Txt>
              <Txt size={10} color="#F2D8D4">24/7 • free from any mobile phone</Txt>
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Call 911" style={({ pressed }) => [styles.heroButton, pressed && styles.pressed]} onPress={() => dial("911")}>
            <PhoneCall size={17} color={colors.red} />
            <Txt size={14} weight="bold" color={colors.red}>Call 911</Txt>
          </Pressable>
        </View>
        <View style={styles.note}><ShieldAlert size={17} color={colors.red} /><Txt size={11} color={colors.maroonDark} style={styles.noteText}>Numbers come from the Batangas City Government emergency directory (May 2026) and public barangay listings. Confirm with the barangay office if a line has changed.</Txt></View>
        {visible.map((category) => {
          const CategoryIcon = category.icon;
          return (
            <View key={category.key} style={styles.category}>
              <View style={styles.sectionTitle}><CategoryIcon size={18} color={colors.maroon} /><Txt size={15} weight="bold">{category.label}</Txt></View>
              {category.contacts.map((contact) => {
                const ContactIcon = contact.icon;
                return (
                  <View key={contact.key} style={styles.contact}>
                    <View style={styles.contactHeader}>
                      <View style={styles.contactIcon}><ContactIcon size={19} color={colors.maroon} /></View>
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
                        <PhoneCall size={15} color={colors.maroon} />
                        <Txt size={13} weight="semibold" style={styles.numberText}>{number}</Txt>
                        <View style={styles.callPill}><Txt size={10} weight="bold" color={colors.maroon}>CALL</Txt></View>
                      </Pressable>
                    ))}
                  </View>
                );
              })}
            </View>
          );
        })}
        {visible.length === 0 && <Txt size={12} color={colors.muted} style={styles.empty}>No matching contacts.</Txt>}
      </ScrollView>
      <ResidentBottomBar active="EmergencyPhonebook" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: { backgroundColor: colors.maroon, paddingHorizontal: 20, paddingTop: 58, paddingBottom: 20, gap: 8 },
  search: { height: 44, flexDirection: "row", alignItems: "center", gap: 9, borderRadius: 9, paddingHorizontal: 12, backgroundColor: "rgba(255,255,255,0.16)" },
  searchInput: { flex: 1, color: colors.white, fontFamily: fonts.regular, fontSize: 13 },
  body: { padding: 17, gap: 11, paddingBottom: 30 },
  hero: { borderRadius: 14, backgroundColor: colors.red, padding: 16, gap: 13 },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 13 },
  heroBadge: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", backgroundColor: colors.white },
  heroText: { flex: 1, gap: 1 },
  heroButton: { height: 46, borderRadius: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.white },
  pressed: { opacity: 0.75 },
  note: { flexDirection: "row", gap: 8, padding: 11, borderRadius: 9, backgroundColor: colors.blush },
  noteText: { flex: 1, lineHeight: 16 },
  category: { gap: 8 },
  sectionTitle: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2 },
  contact: { borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  contactHeader: { flexDirection: "row", alignItems: "center", gap: 11, padding: 10 },
  contactIcon: { width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: 20, backgroundColor: colors.blush },
  contactText: { flex: 1, gap: 3 },
  numberRow: { flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  numberRowFirst: { borderTopWidth: 0 },
  numberRowPressed: { backgroundColor: colors.blush },
  numberText: { flex: 1 },
  callPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: colors.blush, borderWidth: 1, borderColor: colors.border },
  empty: { textAlign: "center", padding: 20 },
});
