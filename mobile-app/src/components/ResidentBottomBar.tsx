import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation, useNavigationState } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { House, Phone, UserRound } from "lucide-react-native";
import { RootStackParamList } from "../navigation/types";

const ACTIVE_COLOR = "#E8890C";
const INACTIVE_COLOR = "#FFFFFF";
const BAR_BG = "#18181A";
const BAR_BORDER = "#C4C4C8";

type Nav = NativeStackNavigationProp<RootStackParamList>;

const TABS = [
  {
    key: "Home",
    label: "Home",
    route: "Home",
    activeRoutes: ["Home"],
    Icon: House,
  },
  {
    key: "SOS",
    label: "SOS",
    route: "EmergencyPhonebook",
    activeRoutes: ["EmergencyPhonebook"],
    Icon: Phone,
  },
  {
    key: "Profile",
    label: "Profile",
    route: "ProfileSettings",
    activeRoutes: [
      "ProfileSettings",
      "PersonalInfo",
      "HouseholdInfo",
      "NotificationSettings",
      "SecuritySettings",
      "HelpSupport",
    ],
    Icon: UserRound,
  },
] as const;

export function ResidentBottomBar() {
  const navigation = useNavigation<Nav>();
  const currentRoute = useNavigationState(
    (state) => state.routes[state.index].name,
  );

  return (
    <View style={styles.container}>
      {TABS.map(({ key, label, route, activeRoutes, Icon }) => {
        const isActive = activeRoutes.some(
          (activeRoute) => activeRoute === currentRoute,
        );
        const color = isActive ? ACTIVE_COLOR : INACTIVE_COLOR;

        return (
          <Pressable
            key={key}
            style={styles.tab}
            onPress={() => {
              if (!isActive) navigation.navigate(route);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={label}
          >
            <View style={styles.iconBox}>
              <Icon size={24} color={color} fill={color} />
            </View>
            <View style={styles.labelBox}>
              <Text style={[styles.label, { color }]}>{label}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginBottom: 20,
    paddingVertical: 12,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: BAR_BORDER,
    backgroundColor: BAR_BG,
  },
  tab: {
    flex: 1,
    alignItems: "center",
  },
  iconBox: {
    height: 28,
    justifyContent: "center",
    alignItems: "center",
  },
  labelBox: {
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: "500",
  },
});