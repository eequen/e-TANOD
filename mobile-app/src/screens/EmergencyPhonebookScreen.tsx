import { useMemo, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, TextInput, View } from "react-native";
import type { LayoutChangeEvent } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PhoneCall, Search, ShieldAlert, Siren } from "lucide-react-native";
import { CollapsingHeaderScreen } from "../components/CollapsingHeaderScreen";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { CATEGORIES, dial } from "../data/emergencyContacts";
import { RootStackParamList } from "../navigation/types";
import { colors, fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "EmergencyPhonebook">;

const HEADER_MAX = 252;
const HEADER_MIN = 156;
const CARD_OVERLAP = 36;
const ESTIMATED_CARD_HEIGHT = 160;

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
    <CollapsingHeaderScreen
      eyebrow="EMERGENCY SUPPORT"
      title="Phonebook"
      subtitle="Important numbers for your community"
      onBack={() => navigation.goBack()}
      headerMaxHeight={HEADER_MAX}
      headerMinHeight={HEADER_MIN}
      cardOverlap={CARD_OVERLAP}
      estimatedCardHeight={ESTIMATED_CARD_HEIGHT}
      contentGap={14}
      keyboardShouldPersistTaps="handled"
      headerBelowTitle={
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
      }
      renderCard={(progress, nativeProgress) => (
        <PhonebookCard progress={progress} nativeProgress={nativeProgress} />
      )}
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
    </CollapsingHeaderScreen>
  );
}

/**
 * Pinned 911 card. The expanded layout matches the original design; while the
 * screen collapses the padding/gap shrink, the badge and "911" scale down, and
 * the "24/7" line fades out and collapses to height 0. The Call 911 button keeps
 * its full height so it stays visible and tappable in the compact state.
 * Owns its own measurement hooks, so it must stay a component.
 */
function PhonebookCard({
  progress,
  nativeProgress,
}: {
  progress: Animated.AnimatedInterpolation<number>;
  nativeProgress: Animated.AnimatedInterpolation<number>;
}) {
  const [sublineHeight, setSublineHeight] = useState(0);
  const sublineMeasured = useRef(false);

  const handleSublineLayout = (event: LayoutChangeEvent) => {
    if (sublineMeasured.current) return;
    const height = event.nativeEvent.layout.height;
    if (height > 0) {
      sublineMeasured.current = true;
      setSublineHeight(height);
    }
  };

  const padding = progress.interpolate({ inputRange: [0, 1], outputRange: [16, 10] });
  const rowGap = progress.interpolate({ inputRange: [0, 1], outputRange: [13, 8] });
  const badgeSize = progress.interpolate({ inputRange: [0, 1], outputRange: [50, 36] });
  const badgeRadius = progress.interpolate({ inputRange: [0, 1], outputRange: [25, 18] });
  const heroScale = nativeProgress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.85] });
  const sirenScale = nativeProgress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.75] });
  const sublineOpacity = nativeProgress.interpolate({
    inputRange: [0, 0.6],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });
  const sublineHeightStyle =
    sublineHeight > 0
      ? progress.interpolate({ inputRange: [0, 1], outputRange: [sublineHeight, 0] })
      : undefined;

  return (
    <Animated.View style={[styles.hero, { padding }]}>
      <Animated.View style={[styles.heroTop, { gap: rowGap }]}>
        <Animated.View
          style={[
            styles.heroBadge,
            { width: badgeSize, height: badgeSize, borderRadius: badgeRadius },
          ]}
        >
          <Animated.View style={{ transform: [{ scale: sirenScale }] }}>
            <Siren size={26} color={colors.red} />
          </Animated.View>
        </Animated.View>

        <View style={styles.heroText}>
          <Animated.View
            style={{
              alignSelf: "flex-start",
              transform: [{ scale: heroScale }],
              transformOrigin: "0% 0%",
            }}
          >
            <Txt size={26} weight="bold" color={colors.white}>911</Txt>
          </Animated.View>
          <Txt size={12} weight="semibold" color={colors.white}>
            National Emergency Hotline
          </Txt>
          <Animated.View
            onLayout={handleSublineLayout}
            style={{
              height: sublineHeightStyle,
              opacity: sublineOpacity,
              overflow: "hidden",
            }}
          >
            <Txt size={10} color="#F2D8D4">
              24/7 • free from any mobile phone
            </Txt>
          </Animated.View>
        </View>
      </Animated.View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Call 911"
        style={({ pressed }) => [styles.heroButton, pressed && styles.pressed]}
        onPress={() => dial("911")}
      >
        <PhoneCall size={17} color={colors.red} />
        <Txt size={14} weight="bold" color={colors.red}>Call 911</Txt>
      </Pressable>
    </Animated.View>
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
  hero: { borderRadius: 14, backgroundColor: colors.red, gap: 13 },
  heroTop: { flexDirection: "row", alignItems: "center" },
  heroBadge: { alignItems: "center", justifyContent: "center", backgroundColor: colors.white },
  heroText: { flex: 1, gap: 1 },
  heroButton: { height: 46, borderRadius: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.white },
  pressed: { opacity: 0.75 },
});
