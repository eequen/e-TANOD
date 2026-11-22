import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ChevronLeft,
  PhoneCall,
  Search,
  ShieldAlert,
  Siren,
} from "lucide-react-native";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { CATEGORIES, dial } from "../data/emergencyContacts";
import { RootStackParamList } from "../navigation/types";
import { colors, fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "EmergencyPhonebook">;

const HEADER_GRADIENT = {
  colors: ["#171719", "#8A260D", "#FE9000", "#AD4804", "#5C0007"] as const,
  locations: [0, 0.15385, 0.70571, 0.90504, 1] as const,
  start: { x: 0, y: 0 },
  end: { x: 1, y: 0 },
};

export default function EmergencyPhonebookScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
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
      <LinearGradient
        colors={[...HEADER_GRADIENT.colors]}
        locations={[...HEADER_GRADIENT.locations]}
        start={HEADER_GRADIENT.start}
        end={HEADER_GRADIENT.end}
        style={styles.header}
      >
        <View style={[styles.headerContent, { paddingTop: insets.top + 12 }]}>
          <View style={styles.headerRow}>
            <Pressable
              onPress={() => navigation.goBack()}
              style={styles.backButton}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <ChevronLeft size={22} color={colors.white} />
            </Pressable>
            <View style={styles.headerText}>
              <Txt size={11} weight="semibold" color="rgba(255,255,255,0.76)">
                EMERGENCY SUPPORT
              </Txt>
              <Txt size={28} weight="bold" color={colors.white} style={styles.headerTitle}>
                Phonebook
              </Txt>
              <Txt size={14} color="rgba(255,255,255,0.9)">
                Important numbers for your community
              </Txt>
            </View>
          </View>

          <View style={styles.search}>
            <Search size={17} color={colors.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search contacts or numbers"
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
              returnKeyType="search"
              accessibilityLabel="Search emergency contacts"
            />
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroBadge}>
              <Siren size={26} color={colors.red} />
            </View>
            <View style={styles.heroText}>
              <Txt size={26} weight="bold" color={colors.white}>911</Txt>
              <Txt size={12} weight="semibold" color={colors.white}>
                National Emergency Hotline
              </Txt>
              <Txt size={10} color="#F2D8D4">
                24/7 • free from any mobile phone
              </Txt>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Call 911"
            style={({ pressed }) => [styles.heroButton, pressed && styles.pressed]}
            onPress={() => dial("911")}
          >
            <PhoneCall size={17} color={colors.red} />
            <Txt size={14} weight="bold" color={colors.red}>Call 911</Txt>
          </Pressable>
        </View>
        <View style={styles.note}>
          <ShieldAlert size={17} color={colors.red} />
          <Txt size={11} color={colors.maroonDark} style={styles.noteText}>
            Numbers come from the Batangas City Government emergency directory
            (May 2026) and public barangay listings. Confirm with the barangay
            office if a line has changed.
          </Txt>
        </View>
        {visible.map((category) => {
          const CategoryIcon = category.icon;
          return (
            <View key={category.key} style={styles.category}>
              <View style={styles.sectionTitle}>
                <CategoryIcon size={18} color={colors.maroon} />
                <Txt size={15} weight="bold">{category.label}</Txt>
              </View>
              {category.contacts.map((contact) => {
                const ContactIcon = contact.icon;
                return (
                  <View key={contact.key} style={styles.contact}>
                    <View style={styles.contactHeader}>
                      <View style={styles.contactIcon}>
                        <ContactIcon size={19} color={colors.maroon} />
                      </View>
                      <View style={styles.contactText}>
                        <Txt size={13} weight="bold">{contact.name}</Txt>
                        {contact.detail ? (
                          <Txt size={10} color={colors.muted}>{contact.detail}</Txt>
                        ) : null}
                      </View>
                    </View>
                    {contact.numbers.map((number, index) => (
                      <Pressable
                        key={number}
                        accessibilityRole="button"
                        accessibilityLabel={`Call ${contact.name} at ${number}`}
                        style={({ pressed }) => [
                          styles.numberRow,
                          index === 0 && styles.numberRowFirst,
                          pressed && styles.numberRowPressed,
                        ]}
                        onPress={() => dial(number)}
                      >
                        <PhoneCall size={15} color={colors.maroon} />
                        <Txt size={13} weight="semibold" style={styles.numberText}>{number}</Txt>
                        <View style={styles.callPill}>
                          <Txt size={10} weight="bold" color={colors.maroon}>CALL</Txt>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                );
              })}
            </View>
          );
        })}
        {visible.length === 0 && (
          <Txt size={12} color={colors.muted} style={styles.empty}>
            No matching contacts.
          </Txt>
        )}
      </ScrollView>

      <View style={{ paddingBottom: Math.max(insets.bottom, 16) - 12 }}>
        <ResidentBottomBar />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 252,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: "hidden",
    zIndex: 1,
  },
  headerContent: {
    paddingHorizontal: 20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: {
    flex: 1,
    gap: 5,
  },
  headerTitle: {
    lineHeight: 36,
  },
  search: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 16,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: colors.white,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 14,
    paddingVertical: 8,
  },
  scroll: {
    flex: 1,
    zIndex: 2,
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 216,
    paddingBottom: 24,
    gap: 14,
  },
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
