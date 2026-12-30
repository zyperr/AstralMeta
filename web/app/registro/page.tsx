import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAccess } from "../core/services/session.service";
import { RegistroFlow } from "../features/auth/components/RegistroFlow";

export const metadata: Metadata = {
  title: "Crear cuenta",
  description: "Creá tu cuenta de AstralMeta con tu email o con Google o Discord.",
  alternates: { canonical: "/registro" },
  robots: { index: false, follow: false },
};

export default async function RegistroPage() {
  const access = await getAccess();
  if (access.status === "admin" || access.status === "denied") redirect("/cuenta");
  return <RegistroFlow />;
}
