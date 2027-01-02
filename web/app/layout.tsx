import type { Metadata } from "next";
import { Instrument_Sans, Sora } from "next/font/google";
import { PanelNav } from "./features/admin/components/PanelNav";
import { BottomNav } from "./core/components/BottomNav";
import { SiteChrome } from "./core/components/SiteChrome";
import { SiteHeader } from "./core/components/SiteHeader";
import { UnsavedChangesProvider } from "./core/components/UnsavedChanges";
import { AccountMenu } from "./features/auth/components/AccountMenu";
import { SearchNavButton } from "./features/search/components/SearchNavButton";
import { SearchProvider } from "./features/search/components/SearchProvider";
import { SearchTrigger } from "./features/search/components/SearchTrigger";
import { BASE_OPEN_GRAPH, SITE_URL } from "./core/utils/site";
import "./globals.css";

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
  display: "swap",
});

const instrument = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "AstralMeta", template: "%s | AstralMeta" },
  description: "Builds, tier lists y datos de Honkai: Star Rail.",
  openGraph: BASE_OPEN_GRAPH,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${sora.variable} ${instrument.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-void font-body text-ivory">
        <UnsavedChangesProvider>
          <SearchProvider>
            <a
              href="#contenido"
              className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:bg-hull focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brass focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brass"
            >
              Saltar al contenido
            </a>
            <SiteChrome
              header={
                <SiteHeader
                  actions={
                    <>
                      <SearchTrigger />
                      <AccountMenu />
                    </>
                  }
                />
              }
              panelBar={<PanelNav />}
              bottomNav={<BottomNav searchAction={<SearchNavButton />} />}
            >
              {children}
            </SiteChrome>
          </SearchProvider>
        </UnsavedChangesProvider>
      </body>
    </html>
  );
}
