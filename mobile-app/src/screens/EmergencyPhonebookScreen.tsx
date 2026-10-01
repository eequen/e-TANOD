import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { MapPin, Phone, Search, ShieldAlert } from "lucide-react-native";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { colors, fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "EmergencyPhonebook">;
const HOTLINES = ["Batangas City Fire Station", "Batangas City Police Station", "Barangay Hall", "City Disaster Risk Reduction Office"];

export default function EmergencyPhonebookScreen(_props: Props) {
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => HOTLINES.filter((name) => name.toLowerCase().includes(search.toLowerCase())), [search]);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Txt size={12} color={colors.white}>Emergency resources</Txt>
        <Txt size={25} weight="bold" color={colors.white}>Phonebook</Txt>
        <View style={styles.search}><Search size={17} color={colors.white} /><TextInput value={search} onChangeText={setSearch} placeholder="Search for a contact" placeholderTextColor="#F2D8D4" style={styles.searchInput} /></View>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.sectionTitle}><Phone size={19} color={colors.maroon} /><Txt size={17} weight="bold">Emergency contacts</Txt></View>
        <View style={styles.note}><ShieldAlert size={17} color={colors.red} /><Txt size={11} color={colors.maroonDark} style={styles.noteText}>Ask the barangay office to verify and add official hotline numbers before relying on this list.</Txt></View>
        {filtered.map((name, index) => (
          <View key={name} style={styles.contact}>
            <View style={[styles.contactIcon, index % 2 === 0 && styles.contactIconWarm]}><Phone size={19} color={colors.maroon} /></View>
            <View style={styles.contactText}><Txt size={13} weight="bold">{name}</Txt><Txt size={10} color={colors.muted}>Phone number not configured</Txt></View>
            <MapPin size={15} color={colors.muted} />
          </View>
        ))}
        {filtered.length === 0 && <Txt size={12} color={colors.muted} style={styles.empty}>No matching contacts.</Txt>}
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
  body: { padding: 17, gap: 11 },
  sectionTitle: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2 },
  note: { flexDirection: "row", gap: 8, padding: 11, borderRadius: 9, backgroundColor: colors.blush },
  noteText: { flex: 1, lineHeight: 16 },
  contact: { minHeight: 66, flexDirection: "row", alignItems: "center", gap: 11, padding: 10, borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  contactIcon: { width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: 20, backgroundColor: colors.surface },
  contactIconWarm: { backgroundColor: colors.blush },
  contactText: { flex: 1, gap: 3 },
  empty: { textAlign: "center", padding: 20 },
});