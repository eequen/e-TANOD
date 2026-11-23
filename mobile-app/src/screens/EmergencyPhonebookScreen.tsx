import { useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PhoneCall, Search, ShieldAlert, Siren } from "lucide-react-native";
import { CollapsingHeader, PROFILE_HEADER_DESIGN } from "../components/CollapsingHeader";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { CATEGORIES, dial } from "../data/emergencyContacts";
import type { Category, Contact } from "../data/emergencyContacts";
import { RootStackParamList } from "../navigation/types";
import { colors, fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "EmergencyPhonebook">;

const NATIONAL_EMERGENCY: Contact = {
  key: "national-emergency",
  name: "911",
  detail: "National Emergency Hotline · 24/7 • Free from any mobile phone",
  icon: Siren,
  numbers: ["911"],
};

export default function EmergencyPhonebookScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();

  const visible = useMemo(
    () => {
      const categories: Category[] = [
        {
          key: "emergency",
          label: "Emergency hotline",
          icon: Siren,
          contacts: [NATIONAL_EMERGENCY],
        },
        ...CATEGORIES,
      ];

      return categories
        .map((category) => ({
          ...category,
          contacts: category.contacts.filter((contact) => {
            if (!query) return true;
            const haystack = [category.label, contact.name, contact.detail ?? "", ...contact.numbers]
              .join(" ")
              .toLowerCase();
            return haystack.includes(query);
          }),
        }))
        .filter((category) => category.contacts.length > 0);
    },
    [query]
  );

  return (
    <CollapsingHeader
      eyebrow="EMERGENCY SUPPORT"
      title="Phonebook"
      subtitle="Important numbers for your community"
      onBack={() => navigation.goBack()}
      centerHeaderContent
      design={PROFILE_HEADER_DESIGN}
      renderStickyContent={() => (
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
      )}
      estimatedStickyContentHeight={48}
      contentGap={14}
      keyboardShouldPersistTaps="handled"
      footer={
        <View style={{ paddingBottom: Math.max(insets.bottom, 16) - 12 }}>
          <ResidentBottomBar />
        </View>
      }
    >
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
              return <PhonebookContactCard key={contact.key} contact={contact} />;
            })}
          </View>
        );
      })}
      {visible.length === 0 && (
        <Txt size={12} color={colors.muted} style={styles.empty}>
          No matching contacts.
        </Txt>
      )}
    </CollapsingHeader>
  );
}

function PhonebookContactCard({ contact }: { contact: Contact }) {
  const ContactIcon = contact.icon;

  return (
    <View style={styles.contactCard}>
      <View style={styles.contactHeader}>
        <View style={styles.contactIcon}>
          <ContactIcon size={20} color="#ffffff" />
        </View>
        <View style={styles.contactText}>
          <Txt size={14} weight="semibold" color="#262626">
            {contact.name}
          </Txt>
          {contact.detail ? (
            <Txt size={12} color="#69666a" style={styles.detailText}>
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
          style={({ pressed }) => [styles.numberRow, pressed && styles.numberRowPressed]}
          onPress={() => dial(number)}
        >
          <PhoneCall size={16} color="#d9081b" />
          <Txt size={13} weight="semibold" color="#262626" style={styles.numberText}>
            {number}
          </Txt>
          <View style={styles.callButton}>
            <Txt size={12} weight="bold" color="#ffffff">Call</Txt>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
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
  note: { flexDirection: "row", gap: 8, padding: 11, borderRadius: 9, backgroundColor: colors.blush },
  noteText: { flex: 1, lineHeight: 16 },
  category: { gap: 8 },
  sectionTitle: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2 },
  contactCard: {
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#ddd9d5",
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
    backgroundColor: "#171719",
    alignItems: "center",
    justifyContent: "center",
  },
  contactText: { flex: 1, gap: 3 },
  detailText: { lineHeight: 16 },
  numberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 58,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#ddd9d5",
  },
  numberRowPressed: { backgroundColor: "#f5f4f2" },
  numberText: { flex: 1 },
  callButton: {
    minWidth: 64,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "#d9081b",
  },
  empty: { textAlign: "center", padding: 20 },
});
