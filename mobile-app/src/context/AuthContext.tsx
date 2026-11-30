import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import React, { createContext, useContext, useEffect, useState } from "react";
import { DeviceEventEmitter, Platform } from "react-native";
import { authApi, Session, setResidentToken } from "../services/api";
import { observeQueuedReports } from "../services/offlineReports";
import { registerPushTokenWithBackend } from "../services/push";

const SESSION_KEY = "etanod.session";

interface AuthContextValue {
  session: Session | null;
  loading: boolean;
  login: (censusId: string, password: string, remember?: boolean) => Promise<void>;
  register: (fullName: string, mobileNumber: string, username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: React.PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        await AsyncStorage.removeItem(SESSION_KEY);
      } catch {
        console.warn("[auth] legacy session cleanup unavailable");
      }

      try {
        if (Platform.OS === "web") return;
        const saved = await SecureStore.getItemAsync(SESSION_KEY);
        if (!saved || !active) return;
        const restored = JSON.parse(saved) as Session;
        const expiry = Date.parse(restored.expiresAt);
        if (!restored.token || !Number.isFinite(expiry) || expiry <= Date.now()) {
          await SecureStore.deleteItemAsync(SESSION_KEY);
          return;
        }
        setResidentToken(restored.token);
        setSession(restored);
      } catch {
        console.warn("[auth] secure session restore unavailable");
        try {
          await SecureStore.deleteItemAsync(SESSION_KEY);
        } catch {
          console.warn("[auth] invalid session cleanup unavailable");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void restore();

    const subscription = DeviceEventEmitter.addListener("resident-session-expired", () => {
      setResidentToken(null);
      setSession(null);
      if (Platform.OS !== "web") {
        SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {
          console.warn("[auth] expired session cleanup unavailable");
        });
      }
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  const saveSession = async (next: Session, remember = true) => {
    if (Platform.OS !== "web") {
      if (remember) {
        await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(next));
      } else {
        await SecureStore.deleteItemAsync(SESSION_KEY);
      }
    }
    setResidentToken(next.token);
    setSession(next);
  };

  const login = async (censusId: string, password: string, remember = true) => {
    console.log("[auth] login called for:", censusId);
    const sess = await authApi.login(censusId, password);
    console.log("[auth] login success, saving session");
    await saveSession(sess, remember);
    console.log("[auth] session saved");
  };

  const register = async (fullName: string, mobileNumber: string, username: string, password: string) => {
    await saveSession(await authApi.register(fullName, mobileNumber, username, password), false);
  };

  const logout = async () => {
    if (Platform.OS !== "web") await SecureStore.deleteItemAsync(SESSION_KEY);
    setResidentToken(null);
    setSession(null);
  };

  // Signed in (fresh login or restored session): register this device for
  // push so bulletins and report updates reach it with the app closed.
  useEffect(() => {
    console.log("[auth] session changed:", session ? "logged in" : "logged out");
    if (session) {
      console.log("[auth] calling registerPushTokenWithBackend");
      void registerPushTokenWithBackend();
    }
  }, [session]);

  useEffect(() => {
    if (!session || Platform.OS === "web") return;
    return observeQueuedReports(session.accountId);
  }, [session?.accountId]);

  return <AuthContext.Provider value={{ session, loading, login, register, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}