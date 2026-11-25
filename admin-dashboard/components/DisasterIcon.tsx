const ICONS: Record<string, string> = {
  fire: "/icons/picon_fire.svg",
  flood: "/icons/picon_flood.svg",
  landslide: "/icons/picon_landslide.svg",
  typhoon: "/icons/picon_typhoon.svg",
};

export function disasterIconSrc(type?: string | null) {
  return ICONS[(type ?? "").toLowerCase()];
}

export default function DisasterIcon({
  type,
  size = 16,
  withLabel = false,
}: {
  type?: string | null;
  size?: number;
  withLabel?: boolean;
}) {
  const src = disasterIconSrc(type);
  const label = type ? type.charAt(0).toUpperCase() + type.slice(1).toLowerCase() : "Unknown";

  return (
    <span className="disaster-icon" role={withLabel ? undefined : "img"} aria-label={withLabel ? undefined : label}>
      {src && <img src={src} alt="" width={size} height={size} />}
      {withLabel && <span>{label}</span>}
    </span>
  );
}