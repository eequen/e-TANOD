"use client";

import { useEffect, useState } from "react";
import { API_URL, getSession } from "@/lib/api";

export default function ProtectedPhoto({ src, alt }: { src: string | null; alt: string }) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setObjectUrl(null);
    setFailed(false);
    const session = getSession();
    if (!src || !session) {
      setFailed(true);
      return;
    }

    fetch(src.startsWith(API_URL) ? src : `${API_URL}${src}`, {
      headers: { Authorization: `Bearer ${session.token}` },
      cache: "no-store",
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Photo request failed (${response.status}).`);
        return response.blob();
      })
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      })
      .catch((cause: unknown) => {
        console.error("[photo] could not load protected report image", cause);
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [src]);

  if (failed) return <div className="photo-empty">Photo unavailable or access denied.</div>;
  return objectUrl ? <img src={objectUrl} alt={alt} /> : <div className="photo-empty">Loading protected photo…</div>;
}
