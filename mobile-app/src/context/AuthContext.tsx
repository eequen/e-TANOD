import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { authApi, Session } from "../services/api";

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
    AsyncStorage.getItem(SESSION_KEY)
      .then((saved) => {
        if (saved) setSession(JSON.parse(saved) as Session);
      })
      .catch(() => AsyncStorage.removeItem(SESSION_KEY))
      .finally(() => setLoading(false));
  }, []);

  const saveSession = async (next: Session, remember = true) => {
    if (remember) {
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(next));
    } else {
      await AsyncStorage.removeItem(SESSION_KEY);
    }
    setSession(next);
  };

  const login = async (censusId: string, password: string, remember = true) => {
    await saveSession(await authApi.login(censusId, password), remember);
  };

  const register = async (fullName: string, mobileNumber: string, username: string, password: string) => {
    await saveSession(await authApi.register(fullName, mobileNumber, username, password));
  };

  const logout = async () => {
    await AsyncStorage.removeItem(SESSION_KEY);
    setSession(null);
  };

  return <AuthContext.Provider value={{ session, loading, login, register, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}