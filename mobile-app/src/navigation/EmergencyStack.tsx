import { useEffect, useRef } from "react";
import { useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator, NativeStackNavigationProp } from "@react-navigation/native-stack";
import EmergencyHubScreen from "../screens/EmergencyHubScreen";
import EmergencyPhonebookScreen from "../screens/EmergencyPhonebookScreen";
import EvacuationCentersScreen from "../screens/EvacuationCentersScreen";
import type { MainTabParamList } from "./MainTabs";

export type EmergencyStackParamList = {
  EmergencyHub: undefined;
  Phonebook: undefined;
  EvacuationCenters: undefined;
};

const Stack = createNativeStackNavigator<EmergencyStackParamList>();

export default function EmergencyStack() {
  const tabNavigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const stackRef = useRef<NativeStackNavigationProp<EmergencyStackParamList> | null>(null);

  // Tapping the active Emergency tab returns to the hub instead of leaving the
  // user stranded inside a detail screen.
  useEffect(() => {
    return tabNavigation.addListener("tabPress", () => {
      stackRef.current?.navigate("EmergencyHub");
    });
  }, [tabNavigation]);

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="EmergencyHub" component={EmergencyHubScreen} />
      <Stack.Screen name="Phonebook" component={EmergencyPhonebookScreen} />
      <Stack.Screen name="EvacuationCenters" component={EvacuationCentersScreen} />
    </Stack.Navigator>
  );
}
