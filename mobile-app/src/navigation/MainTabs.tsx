import React from "react";
import type { NavigatorScreenParams } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import HomeScreen from "../screens/HomeScreen";
import EmergencyStack from "./EmergencyStack";
import type { EmergencyStackParamList } from "./EmergencyStack";
import ProfileStack from "./ProfileStack";
import { ResidentBottomBar } from "../components/ResidentBottomBar";

export type MainTabParamList = {
  Home: undefined;
  Emergency: NavigatorScreenParams<EmergencyStackParamList> | undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

export default function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <ResidentBottomBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: "none" }, // we use our custom floating bar
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen
        name="Emergency"
        component={EmergencyStack}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            e.preventDefault();
            navigation.navigate("Emergency", { screen: "EmergencyHub" });
          },
        })}
      />
      <Tab.Screen name="Profile" component={ProfileStack} />
    </Tab.Navigator>
  );
}