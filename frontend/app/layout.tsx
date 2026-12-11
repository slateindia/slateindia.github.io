import "./globals.css";
import type { ReactNode } from "react";
// fonts are bundled with the app (no third-party request at build time or in the browser)
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import SiteNav from "@/components/SiteNav";

export const metadata = {
  title: "SLATE: Slope Landslide Analytics and Triggering Explorer",
  description: "Interactive research platform for landslide susceptibility and rainfall-triggering analysis in India.",
  authors: [{ name: "Kishan Tiwari" }],
  verification: { google: "4tSiS-_olt6XqO-Ed0cOUpcrZopIZIllhEWh8YmZJb8" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-[100dvh]">
        <SiteNav />
        {children}
      </body>
    </html>
  );
}
