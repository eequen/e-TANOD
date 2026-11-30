import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight, MapPinned, PhoneCall } from "lucide-react-native";
import { CollapsingHeader, PROFILE_HEADER_DESIGN } from "../components/CollapsingHeader";
import { Txt } from "../components/Txt";
import type { EmergencyStackParamList } from "../navigation/EmergencyStack";
import { colors, fonts } from "../theme";

type Props = NativeStackScreenProps<EmergencyStackParamList, "EmergencyHub">;

const ui = {
  background: "#f5f4f2",
  text: "#262626",
  muted: "#69666a",
  border: "#ddd9d5",
  white: "#ffffff",
  peach: "#fff1df",
  orange: "#ff8c00",
  teal: "#0f766e",
};

export default function EmergencyHubScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.screen}>
      <CollapsingHeader
        eyebrow="STAY SAFE"
        title="Emergency"
        subtitle="Get help or find a place quickly"
        design={PROFILE_HEADER_DESIGN}
        contentTopGap={12}
        contentStyle={[styles.body, { paddingBottom: 120 + insets.bottom }]}
      >
        <View style={styles.choices}>
          <HubCard
            icon={PhoneCall}
            tint={ui.orange}
            iconBg={ui.peach}
            title="Emergency Phonebook"
            description="Call barangay, city, and national hotlines"
            accessibilityLabel="Open emergency phonebook"
            onPress={() => navigation.navigate("Phonebook")}
          />
          <HubCard
            icon={MapPinned}
            tint={ui.teal}
            iconBg="#e7f6f4"
            title="Evacuation Centers"
            description="Find the nearest shelter and get directions"
            accessibilityLabel="Open evacuation centers"
            onPress={() => navigation.navigate("EvacuationCenters")}
          />
        </View>
      </CollapsingHeader>
    </View>
  );
}

function HubCard({
  icon: Icon,
  tint,
  iconBg,
  title,
  description,
  accessibilityLabel,
  onPress,
}: {
  icon: React.ComponentType<{ size?: number; color?: string }>;
  tint: string;
  iconBg: string;
  title: string;
  description: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <View style={[styles.iconBg, { backgroundColor: iconBg }]}>
        <Icon size={28} color={tint} />
      </View>
      <View style={styles.copy}>
        <Txt size={16} weight="bold" color={ui.text} style={styles.title}>
          {title}
        </Txt>
        <Txt size={12} color={ui.muted} style={styles.description}>
          {description}
        </Txt>
      </View>
      <ChevronRight size={22} color={ui.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.background },
  body: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    gap: 14,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  choices: {
    flexGrow: 1,
    justifyContent: "center",
    gap: 18,
    paddingVertical: 12,
  },
  card: {
    minHeight: 96,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: ui.border,
    backgroundColor: ui.white,
    shadowColor: "#1f140f",
    shadowOpacity: 0.07,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  iconBg: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: { flex: 1, gap: 4 },
  title: { fontFamily: fonts.workSansBold, fontSize: 17 },
  description: { fontFamily: fonts.nunitoRegular, lineHeight: 17 },
  pressed: { opacity: 0.85 },
});
