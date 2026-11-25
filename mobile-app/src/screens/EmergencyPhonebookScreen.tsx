import { useId, useMemo, useState } from "react";
import {
  Pressable,
  StyleProp,
  StyleSheet,
  TextInput,
  View,
  ViewStyle,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PhoneCall, Search, ShieldAlert, Siren } from "lucide-react-native";
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { CollapsingHeader, PROFILE_HEADER_DESIGN } from "../components/CollapsingHeader";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { CATEGORIES, dial } from "../data/emergencyContacts";
import type { Category, Contact } from "../data/emergencyContacts";
import { RootStackParamList } from "../navigation/types";
import { colors, fonts, gradients } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "EmergencyPhonebook">;

const NATIONAL_EMERGENCY: Contact = {
  key: "national-emergency",
  name: "911",
  detail: "National Emergency Hotline · 24/7 · Free from any mobile phone",
  icon: Siren,
  numbers: ["911"],
};

function GradientButton({
  children,
  onPress,
  accessibilityLabel,
  style,
}: {
  children: React.ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
}) {

  const id = useId().replace(/:/g, "");
  const { colors: stops, locations } = gradients.callButtons;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.gradientButton,
        style,
        pressed && styles.pressed,
      ]}
    >
      <Svg
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <Defs>
          <SvgLinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            {stops.map((color, i) => (
              <Stop
                key={`${id}-${i}`}
                offset={`${locations[i] * 100}%`}
                stopColor={color}
              />
            ))}
          </SvgLinearGradient>
        </Defs>
        <Rect width="100" height="100" fill={`url(#${id})`} />
      </Svg>
      {children}
    </Pressable>
  );
}

export default function EmergencyPhonebookScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();

  const visible = useMemo(() => {
    const categories: Category[] = [
      { key: "emergency", label: "Emergency hotline", icon: Siren, contacts: [NATIONAL_EMERGENCY] },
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
  }, [query]);

  return (
    <CollapsingHeader
      title="Phonebook"
      onBack={() => navigation.goBack()}
      centerHeaderContent
      design={PROFILE_HEADER_DESIGN}
      renderStickyContent={() => (
        <View style={styles.search}>
          <Search size={17} color={colors.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search for a contact"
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
      <View style={styles.notice}>
        <View style={styles.noticeTitle}>
          <ShieldAlert size={16} color={colors.red} />
          <Txt size={14} weight="bold" color="#262626">Notice</Txt>
        </View>
        <Txt size={11} color="#4a4648" style={styles.noticeText}>
          Numbers come from the Batangas City Government emergency directory
          (May 2026) and public barangay listings. Confirm with the barangay
          office if a line has changed.
        </Txt>
      </View>

      {visible.map((category) => (
        <View key={category.key} style={styles.category}>
          {category.key !== "emergency" && (
            <Txt size={14} weight="bold" color="#262626" style={styles.sectionTitle}>
              {category.label}
            </Txt>
          )}
          {category.contacts.map((contact) =>
            category.key === "emergency" ? (
              <EmergencyHeroCard key={contact.key} contact={contact} />
            ) : (
              <PhonebookContactCard key={contact.key} contact={contact} />
            ),
          )}
        </View>
      ))}

      {visible.length === 0 && (
        <Txt size={12} color={colors.muted} style={styles.empty}>
          No matching contacts.
        </Txt>
      )}
    </CollapsingHeader>
  );
}

function EmergencyHeroCard({ contact }: { contact: Contact }) {
  return (
    <View style={styles.heroCard}>
      <Txt size={28} weight="bold" color="#262626">{contact.name}</Txt>
      <Txt size={13} weight="semibold" color="#262626">National Emergency Hotline</Txt>
      <Txt size={12} color="#69666a" style={styles.detailText}>
        24/7 · Free from any mobile phone
      </Txt>
      <GradientButton
        accessibilityLabel={`Call ${contact.name}`}
        onPress={() => dial(contact.numbers[0])}
        style={styles.heroButton}
      >
        <PhoneCall size={16} color="#ffffff" />
        <Txt size={13} weight="bold" color="#ffffff">Call 911</Txt>
      </GradientButton>
    </View>
  );
}

function PhonebookContactCard({ contact }: { contact: Contact }) {
  return (
    <View style={styles.contactCard}>
      <View style={styles.contactHeader}>
        <View style={styles.contactIcon}>
          <contact.icon size={20} color="#ffffff" />
        </View>
        <View style={styles.contactText}>
          <Txt size={14} weight="semibold" color="#262626">{contact.name}</Txt>
          {contact.detail ? (
            <Txt size={12} color="#69666a" style={styles.detailText}>
              {contact.detail}
            </Txt>
          ) : null}
        </View>
      </View>
      {contact.numbers.map((number) => (
        <View key={number} style={styles.numberRow}>
          <PhoneCall size={16} color="#69666a" />
          <Txt size={13} weight="semibold" color="#262626" style={styles.numberText}>
            {number}
          </Txt>
          <GradientButton
            accessibilityLabel={`Call ${contact.name} at ${number}`}
            onPress={() => dial(number)}
            style={styles.callButton}
          >
            <Txt size={12} weight="bold" color="#ffffff">Call</Txt>
          </GradientButton>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    margin: 8,
    gap: 20,
    borderRadius: 24,
    shadowColor: "#000000",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
    paddingHorizontal: 25,
    backgroundColor: colors.white,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 14,
    paddingVertical: 8,
  },
  notice: {
    gap: 6,
    padding: 14,
    margin: 12,
    borderRadius: 12,
    backgroundColor: "#e9e9ea",
    borderWidth: 1,
    borderColor: "#b9b9bd",
  },
  noticeTitle: { flexDirection: "row", alignItems: "center", gap: 8 },
  noticeText: { lineHeight: 16 },
  category: { gap: 10 },
  sectionTitle: { marginTop: 4 },
  heroCard: {
    gap: 4,
    padding: 16,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#ddd9d5",
  },
  gradientButton: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 100,
    overflow: "hidden",
  },
  heroButton: {
    marginTop: 10,
  },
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
    borderRadius: 21,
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
  numberText: { flex: 1 },
  callButton: {
    height: 36,
    minWidth: 100,
    paddingHorizontal: 14,
    borderRadius: 100,
    shadowColor: "#000000",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  pressed: { opacity: 0.85 },
  empty: { textAlign: "center", padding: 20 },
});