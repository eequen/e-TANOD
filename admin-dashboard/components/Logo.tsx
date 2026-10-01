import { MapPin } from "lucide-react";

export default function Logo({ size = 34 }: { size?: number }) {
  return (
    <span className="logo" style={{ fontSize: size }} aria-label="e-TANOD">
      <span className="logo-e">e-</span><span className="logo-t">TAN</span>
      <MapPin className="logo-pin" aria-hidden size={size * 0.72} strokeWidth={3} />
      <span className="logo-t">D</span>
    </span>
  );
}
