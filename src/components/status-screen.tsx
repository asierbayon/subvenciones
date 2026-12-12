import Image from "next/image";
import type { ReactNode } from "react";

type StatusScreenProps = {
  illustration: "missing" | "error" | "archive";
  eyebrow: string;
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  details?: ReactNode;
};

export function StatusScreen({ illustration, eyebrow, title, children, actions, details }: StatusScreenProps) {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-6 text-center md:min-h-[55svh] md:grid-cols-[1.1fr_1fr] md:gap-10 md:py-8 md:text-left lg:gap-16">
      <Image
        src={`/pagastu/${illustration}.webp`}
        alt=""
        width={920}
        height={690}
        unoptimized
        loading="eager"
        className="mx-auto w-[min(66%,16rem)] mix-blend-multiply md:order-last md:w-full"
      />
      <div className="min-w-0">
        <p className="eyebrow justify-center wrap-anywhere md:justify-start">{eyebrow}</p>
        <h1 className={illustration === "archive"
          ? "section-title mt-4 text-balance"
          : "mt-4 font-poster text-[clamp(2.75rem,6vw,5.5rem)] leading-[1.04] font-normal tracking-tight text-balance uppercase"
        }>
          {title}
        </h1>
        <div className="mx-auto mt-4 max-w-lg leading-relaxed text-pretty text-muted md:mx-0 lg:text-lg">
          {children}
        </div>
        {actions && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-4 md:justify-start">
            {actions}
          </div>
        )}
        {details && <div className="mt-7 text-left">{details}</div>}
      </div>
    </section>
  );
}
