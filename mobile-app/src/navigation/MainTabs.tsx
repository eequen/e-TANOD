import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import HomeScreen from "../screens/HomeScreen";
import EmergencyPhonebookScreen from "../screens/EmergencyPhonebookScreen";
import ProfileStack from "./ProfileStack";
import { ResidentBottomBar } from "../components/ResidentBottomBar";

export type MainTabParamList = {
  Home: undefined;
  SOS: undefined;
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
      <Tab.Screen name="SOS" component={EmergencyPhonebookScreen} />
      <Tab.Screen name="Profile" component={ProfileStack} />
    </Tab.Navigator>
  );
}