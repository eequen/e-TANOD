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
 * Requests notification permission at app startup (before login).
 * Shows the system prompt immediately on first launch so the user
 * can grant permission even before signing in.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;

    const { granted } = await Notifications.requestPermissionsAsync();
    return granted;
  } catch {
    console.warn("[push] permission request failed");
    return false;
  }
}

/**
 * Gets the Expo push token and registers it with the backend.
 * Called after login when we have a valid resident token.
 */
export async function registerPushTokenWithBackend(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    console.log("[push] permission status:", status);
    if (status !== "granted") {
      console.warn("[push] permission not granted, skipping registration");
      return;
    }

    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)
      ?.eas?.projectId;
    console.log("[push] projectId:", projectId);
    if (!projectId) {
      console.warn("[push] no projectId in expoConfig.extra.eas");
      return;
    }

    console.log("[push] requesting Expo push token...");
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    console.log("[push] got token:", data);
    await notificationsApi.registerPushToken(data);
    console.log("[push] token registered with backend");
  } catch (e) {
    console.error("[push] registration failed:", e);
  }
}

/** Legacy alias for backward compatibility. */
export async function registerDeviceForPush(): Promise<void> {
  await registerPushTokenWithBackend();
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
