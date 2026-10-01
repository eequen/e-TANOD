import React from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CircleUserRound, House, Phone } from "lucide-react-native";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";
import { Txt } from "./Txt";

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Tab = "Home" | "EmergencyPhonebook" | "ProfileSettings";

export function ResidentBottomBar({ active }: { active: Tab }) {
  const navigation = useNavigation<Nav>();
  const items = [
    { route: "Home" as const, label: "Home", icon: House },
    { route: "EmergencyPhonebook" as const, label: "SOS", icon: Phone },
    { route: "ProfileSettings" as const, label: "Profile", icon: CircleUserRound },
  ];

  return (
    <View style={styles.bar}>
      {items.map(({ route, label, icon: Icon }) => {
        const selected = active === route;
        return (
          <Pressable
            key={route}
            style={styles.item}
            onPress={() => navigation.navigate(route)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
          >
            <View style={[styles.icon, selected && styles.selectedIcon]}>
              <Icon size={21} color={selected ? colors.maroon : colors.white} />
            </View>
            <Txt size={10} weight="bold" color={colors.white}>{label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { minHeight: 66, flexDirection: "row", alignItems: "center", justifyContent: "space-around", backgroundColor: colors.maroonDark, paddingHorizontal: 12, paddingBottom: 4 },
  item: { flex: 1, alignItems: "center", justifyContent: "center", gap: 1, minHeight: 58 },
  icon: { width: 38, height: 38, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  selectedIcon: { width: 48, height: 48, backgroundColor: colors.white, marginTop: -14 },
});