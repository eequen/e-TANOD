"use client";

import { AlertCircle } from "lucide-react";
import type { ReactNode } from "react";

export default function ErrorBanner({ children, message }: { message: string; children?: ReactNode }) {
  return (
    <div className="error-banner" role="alert">
      <AlertCircle size={18} aria-hidden="true" />
      <span>{message}</span>
      {children}
    </div>
  );
}
