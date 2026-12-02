import { AlertTypeNav } from "@/components/alert-type-nav";

export default function AlertasLayout({ children }: { children: React.ReactNode }) {
  return <>
    <AlertTypeNav />
    {children}
  </>;
}
