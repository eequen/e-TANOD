import { createNativeStackNavigator } from "@react-navigation/native-stack";
import EmergencyHubScreen from "../screens/EmergencyHubScreen";
import EmergencyPhonebookScreen from "../screens/EmergencyPhonebookScreen";
import EvacuationCentersScreen from "../screens/EvacuationCentersScreen";

export type EmergencyStackParamList = {
  EmergencyHub: undefined;
  Phonebook: undefined;
  EvacuationCenters: undefined;
};

const Stack = createNativeStackNavigator<EmergencyStackParamList>();

export default function EmergencyStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="EmergencyHub" component={EmergencyHubScreen} />
      <Stack.Screen name="Phonebook" component={EmergencyPhonebookScreen} />
      <Stack.Screen name="EvacuationCenters" component={EvacuationCentersScreen} />
    </Stack.Navigator>
  );
}
