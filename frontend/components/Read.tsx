import { ReactNode } from "react";
import SiteFooter from "@/components/SiteFooter";

/** Shell for reading pages: centred column and the site footer. */
export default function Read({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return (
    <>
      <main className={`mx-auto min-h-[calc(100dvh-3.5rem-4.5rem)] px-4 py-8 md:px-6 ${narrow ? "max-w-4xl" : "max-w-7xl"}`}>{children}</main>
      <SiteFooter />
    </>
  );
}
