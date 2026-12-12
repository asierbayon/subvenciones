import { colorPartido } from "@/lib/candidaturas";

const tones = {
  blue: "bg-blue-100 text-blue-800",
  red: "bg-red-100 text-red-800",
  green: "bg-green-100 text-green-800",
  lime: "bg-lime-100 text-lime-800",
  orange: "bg-orange-100 text-orange-800",
  purple: "bg-purple-100 text-purple-800",
  rose: "bg-rose-100 text-rose-800",
  yellow: "bg-yellow-100 text-yellow-800",
  teal: "bg-teal-100 text-teal-800",
  sky: "bg-sky-100 text-sky-800",
  neutral: "bg-subtle text-muted",
};

export function PartyBadge({ party, children }: { party: string; children?: React.ReactNode }) {
  return (
    <span className={`inline-block max-w-full rounded px-1.5 py-0.5 text-xs font-bold wrap-anywhere ${tones[colorPartido(party)]}`}>
      {children ?? party}
    </span>
  );
}
