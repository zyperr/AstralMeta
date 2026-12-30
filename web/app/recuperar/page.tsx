import type { Metadata } from "next";
import { RecoverFlow } from "../features/auth/components/RecoverFlow";

export const metadata: Metadata = {
  title: "Recuperar contraseña",
  description: "Elegí una contraseña nueva para tu cuenta de AstralMeta con un código por email.",
  alternates: { canonical: "/recuperar" },
  robots: { index: false, follow: false },
};

export default function RecuperarPage() {
  return <RecoverFlow />;
}
