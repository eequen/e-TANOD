export type Tone = "red" | "orange" | "green" | "blue" | "gray" | "yellow";

export default function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}
