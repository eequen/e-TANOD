import Image from "next/image";

export default function Logo({
  size = 34,
  variant = "light",
}: {
  size?: number;
  variant?: "light" | "dark";
}) {
  return (
    <Image
      src={variant === "light" ? "/logos/etanod-wordmark.png" : "/logos/etanod-wordmark-ink.png"}
      alt="e-TANOD"
      width={630}
      height={184}
      priority
      className="logo-img"
      style={{ height: size, width: "auto" }}
    />
  );
}
