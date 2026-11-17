"use client";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./api";

export function useApi<T>(path: string | null, pollMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (): Promise<T | null> => {
    if (!path) { setLoading(false); setData(null); setError(null); setErrorStatus(null); return null; }
    try {
      const result = await api<T>(path);
      setData(result);
      setError(null);
      setErrorStatus(null);
      return result;
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Something went wrong. Please try again.");
      setErrorStatus(cause instanceof ApiError ? cause.status : null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    setLoading(true);
    void load();
    if (!pollMs) return;
    const timer = setInterval(() => { void load(); }, pollMs);
    return () => clearInterval(timer);
  }, [load, pollMs]);

  return { data, error, errorStatus, loading, reload: load };
}
