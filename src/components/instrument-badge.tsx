import { Badge } from "@/components/ui/badge";
import { formatInstrumentLabel } from "@/lib/instrument-label";
import { cn } from "@/lib/utils";

const inkByTone = {
  neutral: "text-ink",
  accent: "",
  terra: "",
};

type InstrumentBadgeProps = {
  value: string;
  tone?: keyof typeof inkByTone;
  className?: string;
};

export const InstrumentBadge = ({ value, tone = "neutral", className }: InstrumentBadgeProps) => {
  const label = formatInstrumentLabel(value);

  return (
    <Badge
      tone={tone}
      title={label.official}
      className={cn(
        "max-w-full shrink-0 align-middle px-2 py-0.5 text-[11px] leading-none font-semibold tracking-tight whitespace-nowrap",
        inkByTone[tone],
        className,
      )}
    >
      {label.short}
    </Badge>
  );
};
