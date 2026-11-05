import Image from "next/image";

export default function Logo({
  size = 34,
  variant = "light",
  iconOnly = false,
}: {
  size?: number;
  variant?: "light" | "dark";
  /** Crop the wordmark down to its leading "e-" mark (collapsed sidebar). */
  iconOnly?: boolean;
}) {
  return (
    <Image
      src={variant === "light" ? "/logos/etanod-wordmark.png" : "/logos/etanod-wordmark-ink.png"}
      alt="e-TANOD"
      width={630}
      height={184}
      priority
      className="logo-img"
      style={
        iconOnly
          ? { height: size, width: size, objectFit: "cover", objectPosition: "left center" }
          : { height: size, width: "auto" }
      }
    />
  );
}
