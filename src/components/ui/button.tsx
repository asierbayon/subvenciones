import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg border-[1.5px] text-sm font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default: "border-ink bg-flame text-black hover:bg-ink hover:text-paper",
        outline: "border-ink bg-elev text-ink hover:bg-highlight",
        ghost: "border-transparent text-muted hover:bg-highlight hover:text-ink",
      },
      size: {
        default: "h-10 px-4 py-2",
        lg: "min-h-12 px-3 py-3 text-sm shadow-[3px_3px_0_var(--ink)] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none max-[365px]:w-full lg:px-5 lg:text-base",
        sm: "h-8 px-3 text-xs",
        icon: "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  };

export const Button = ({ className, variant, size, asChild = false, ...props }: ButtonProps) => {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (asChild) {
    return <Slot className={classes} {...props} />;
  }
  return <button className={classes} {...props} />;
};
