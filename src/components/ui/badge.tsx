import { cn } from "@/lib/utils";

const tones = {
  neutral: "bg-subtle text-muted ring-line-strong/60",
  accent: "bg-accent-soft text-accent ring-accent-border",
  terra: "bg-terra-soft text-terra ring-terra-border",
};

type BadgeProps = {
  children: React.ReactNode;
  tone?: keyof typeof tones;
  className?: string;
  title?: string;
};

export const Badge = ({ children, tone = "neutral", className, title }: BadgeProps) => (
  <span
    title={title}
    className={cn(
      "inline-flex max-w-full items-center rounded-full px-2.5 py-0.5 text-xs leading-4 font-medium ring-1 ring-inset",
      tones[tone],
      className,
    )}
  >
    {children}
  </span>
);
