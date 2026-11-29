import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { OfflineBanner } from "@/components/feedback/OfflineBanner";
import { AppProviders } from "@/components/layout/AppProviders";
import { SkipLink } from "@/components/layout/SkipLink";
import { TopBar } from "@/components/layout/TopBar";
import "@/styles/globals.css";

// next/font downloads the files at build time and serves them from this app's own origin, so
// no font CDN is contacted at runtime (DESIGN.md §4.1, DD2; ARCHITECTURE.md §11).
const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-plex-sans",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-plex-mono",
});

export const metadata: Metadata = {
  title: { default: "NEXUS", template: "%s · NEXUS" },
  description:
    "Find any room in a multi-floor building, with accessible routes and live rerouting around closures.",
};

export const viewport: Viewport = {
  themeColor: "#101a2b",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable}`}>
      <body>
        <AppProviders>
          <SkipLink />
          <TopBar />
          <OfflineBanner />
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
