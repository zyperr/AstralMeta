import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAccess } from "../core/services/session.service";
import { one } from "../core/utils/search-params";
import { LoginScreen } from "../features/auth/components/LoginScreen";
import { loginNotice, oauthNotice } from "../features/auth/utils/auth.errors";
import { safeNext } from "../features/auth/utils/registro.flow";

export const metadata: Metadata = {
  title: "Ingresar",
  description: "Ingresá a AstralMeta con Google, Discord o tu email.",
  alternates: { canonical: "/ingresar" },
  robots: { index: false, follow: false },
};

export default async function IngresarPage({ searchParams }: PageProps<"/ingresar">) {
  const params = await searchParams;
  const error = one(params.error) ?? null;
  const proveedor = one(params.proveedor) ?? null;
  const next = safeNext(one(params.next));

  const access = await getAccess();
  if (access.status === "admin" || access.status === "denied") {
    // Con sesión, los errores de vincular o confirmar con el proveedor se muestran en /cuenta.
    if (error) {
      const query = new URLSearchParams({ error });
      if (proveedor) query.set("proveedor", proveedor);
      redirect(`/cuenta?${query}`);
    }
    redirect(next ?? "/cuenta");
  }
  // Sin poder comprobar la sesión igual se puede ingresar.

  const notice = oauthNotice(error, proveedor) ?? loginNotice(one(params.aviso), one(params.fecha));
  return <LoginScreen notice={notice} next={next} />;
}
