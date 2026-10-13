import React, { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import MapView, { Marker, Region, UrlTile } from "react-native-maps";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { LocateFixed, MapPin, Navigation, TriangleAlert } from "lucide-react-native";
import { ErrorBanner } from "../components/ErrorBanner";
import { ScreenHeader } from "../components/ScreenHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { getErrorMessage, householdsApi, HouseholdInfo, reportsApi, CasualtyReport } from "../services/api";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ResidentMap">;
const DEFAULT_REGION: Region = { latitude: 13.7609, longitude: 121.0605, latitudeDelta: 0.012, longitudeDelta: 0.012 };

export default function ResidentMapScreen({ navigation: _navigation }: Props) {
  const { session } = useAuth();
  const [households, setHouseholds] = useState<HouseholdInfo[]>([]);
  const [reports, setReports] = useState<CasualtyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const home = session?.household;
  const region: Region = home ? { latitude: home.latitude, longitude: home.longitude, latitudeDelta: 0.009, longitudeDelta: 0.009 } : DEFAULT_REGION;

  useEffect(() => {
    let active = true;
    Promise.all([householdsApi.list(), reportsApi.list()])
      .then(([householdRows, reportRows]) => {
        if (!active) return;
        setHouseholds(householdRows);
        setReports(reportRows);
      })
      .catch((cause) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const openDirections = () => {
    if (!home) return;
    const query = `${home.latitude},${home.longitude}`;
    void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`);
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScreenHeader title="Resident map" onBack={() => _navigation.goBack()} />
      <View style={styles.mapWrap}>
        <MapView style={styles.map} initialRegion={region} showsUserLocation mapType="none">
          <UrlTile urlTemplate="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}" maximumZ={19} flipY={false} />
          {households.map((household) => (
            <Marker
              key={`household-${household.householdId}`}
              coordinate={{ latitude: household.latitude, longitude: household.longitude }}
              title={household.householdId === home?.householdId ? "Your household" : `Household ${household.householdId}`}
              description={household.address}
              pinColor={household.householdId === home?.householdId ? colors.maroon : colors.pinOrange}
            />
          ))}
          {reports.map((report) => (
            <Marker key={`report-${report.reportId}`} coordinate={{ latitude: report.latitude, longitude: report.longitude }} title={`Report ${report.reportId}`} description={`${report.disasterType ?? "Incident"} · ${report.status}`} pinColor={report.priorityTag === "Red" ? colors.red : report.priorityTag === "Orange" ? colors.pinOrange : colors.green} />
          ))}
        </MapView>
        {loading && <View style={styles.loading}><ActivityIndicator size="large" color={colors.maroon} /><Txt size={12} weight="semibold">Loading households and reports…</Txt></View>}
        {error && <View style={styles.error}><ErrorBanner message={error} /></View>}
        <View style={styles.legend}>
          <View style={styles.legendRow}><MapPin size={14} color={colors.maroon} /><Txt size={10}>Your household</Txt></View>
          <View style={styles.legendRow}><TriangleAlert size={14} color={colors.pinOrange} /><Txt size={10}>Casualty report</Txt></View>
          <Txt size={8} color={colors.muted}>Tiles © Esri & contributors</Txt>
        </View>
        <Pressable style={styles.locate} onPress={openDirections} accessibilityRole="button" accessibilityLabel="Open your location in maps"><LocateFixed size={20} color={colors.maroon} /></Pressable>
      </View>
      <View style={styles.footer}>
        <View style={styles.footerText}><Txt size={14} weight="bold">{home?.zone ?? "Barangay Tabangao Ambulong"}</Txt><Txt size={10} color={colors.muted} numberOfLines={1}>{home?.address ?? "Household location is not linked to this account"}</Txt></View>
        <Pressable onPress={openDirections} style={styles.directions} accessibilityRole="button"><Navigation size={17} color={colors.white} /><Txt size={11} weight="bold" color={colors.white}>Directions</Txt></Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  mapWrap: { flex: 1, position: "relative" },
  map: { flex: 1 },
  loading: { position: "absolute", alignSelf: "center", top: 18, flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 10, backgroundColor: colors.white },
  error: { position: "absolute", top: 10, left: 10, right: 10 },
  legend: { position: "absolute", left: 12, bottom: 12, gap: 7, padding: 10, borderRadius: 9, backgroundColor: colors.white },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  locate: { position: "absolute", right: 13, bottom: 15, width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 22, backgroundColor: colors.white },
  footer: { flexDirection: "row", alignItems: "center", gap: 10, padding: 13, borderTopWidth: 1, borderColor: colors.border },
  footerText: { flex: 1, gap: 4 },
  directions: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8, backgroundColor: colors.maroon },
});