import { colorPartido } from "@/lib/candidaturas";

const tones = {
  blue: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  red: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  green: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200",
  lime: "bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-200",
  orange: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
  purple: "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-200",
  rose: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
  yellow: "bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-200",
  teal: "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200",
  sky: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  neutral: "bg-subtle text-muted",
};

export function PartyBadge({ party, children }: { party: string; children?: React.ReactNode }) {
  return (
    <span className={`inline-block max-w-full rounded px-1.5 py-0.5 text-xs font-bold wrap-anywhere ${tones[colorPartido(party)]}`}>
      {children ?? party}
    </span>
  );
}
