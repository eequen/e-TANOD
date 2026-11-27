import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import ProfileSettingsScreen from "../screens/ProfileSettingsScreen";
import PersonalInfoScreen from "../screens/PersonalInfoScreen";
import HouseholdInfoScreen from "../screens/HouseholdInfoScreen";
import NotificationSettingsScreen from "../screens/NotificationSettingsScreen";
import SecuritySettingsScreen from "../screens/SecuritySettingsScreen";
import HelpSupportScreen from "../screens/HelpSupportScreen";

export type ProfileStackParamList = {
  ProfileSettings: undefined;
  PersonalInfo: undefined;
  HouseholdInfo: undefined;
  NotificationSettings: undefined;
  SecuritySettings: undefined;
  HelpSupport: undefined;
};

const Stack = createNativeStackNavigator<ProfileStackParamList>();

export default function ProfileStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ProfileSettings" component={ProfileSettingsScreen} />
      <Stack.Screen name="PersonalInfo" component={PersonalInfoScreen} />
      <Stack.Screen name="HouseholdInfo" component={HouseholdInfoScreen} />
      <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
      <Stack.Screen name="SecuritySettings" component={SecuritySettingsScreen} />
      <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
    </Stack.Navigator>
  );
}