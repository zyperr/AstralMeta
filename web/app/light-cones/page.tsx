import type { Metadata } from "next";
import { Instrument_Sans, Sora } from "next/font/google";
import { LightConeBrowser } from "../features/light-cones/components/LightConeBrowser";
import { getLightCones } from "../features/light-cones/services/light-cone.service";
import "../features/light-cones/styles/light-cones.css";

const sora = Sora({
  subsets: ["latin"],
  variable: "--font-sora",
  display: "swap",
});

const instrument = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Conos de luz | AstralMeta",
  description:
    "Catálogo de conos de luz de Honkai: Star Rail con efectos pasivos por superposición, estadísticas base y mejores portadores.",
};

export default async function LightConesPage() {
  const catalog = await getLightCones();

  return (
    <div
      className={`${sora.variable} ${instrument.variable} relative isolate min-h-screen overflow-x-clip bg-lc-void font-lc-body text-[15px] leading-normal text-lc-ivory`}
    >
      <LightConeBrowser catalog={catalog} />
    </div>
  );
}
