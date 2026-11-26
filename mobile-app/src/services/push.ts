import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { notificationsApi } from "./api";

/** Android channel for barangay alerts; must exist before the backend pushes. */
export const ALERT_CHANNEL_ID = "etanod-alerts";

/**
 * Sets foreground display behavior and creates the Android notification
 * channel. Called once at app start, before any push can arrive.
 */
export function configurePushNotifications(): void {
  if (Platform.OS === "web") return;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === "android") {
    Notifications.setNotificationChannelAsync(ALERT_CHANNEL_ID, {
      name: "Barangay alerts",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#5C0007",
    }).catch(() => {
      // Channel creation is best-effort; notifications fall back to the default.
    });
  }
}

/**
 * Requests notification permission and uploads this device's Expo push token
 * to the API so bulletins and report updates reach the phone even when the
 * app is closed. Best-effort: a declined permission or offline device never
 * blocks sign-in — the in-app feed keeps working either way.
 */
export async function registerDeviceForPush(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const existing = await Notifications.getPermissionsAsync();
    const granted =
      existing.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return;

    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)
      ?.eas?.projectId;
    if (!projectId) return;

    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await notificationsApi.registerPushToken(data);
  } catch {
    console.warn("[push] device registration skipped");
  }
}

/** Payload the backend attaches to every push, used for tap navigation. */
export interface PushPayload {
  type?: "bulletin" | "report";
  reportId?: number;
  broadcastId?: number;
}

export function pushPayloadOf(response: Notifications.NotificationResponse): PushPayload | null {
  const data = response.notification.request.content.data as PushPayload | undefined;
  return data ?? null;
}
