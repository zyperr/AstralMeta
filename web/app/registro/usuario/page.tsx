import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { PAGE_HEADER_CLASS } from "../../core/components/filters/PageHeader";
import { one } from "../../core/utils/search-params";
import { ProviderIcon } from "../../features/auth/components/AuthIcons";
import { AuthScreen, StepBar, StepIntro } from "../../features/auth/components/AuthScreen";
import { ChooseUsernameForm } from "../../features/auth/components/ChooseUsernameForm";
import { Notice } from "../../features/auth/components/Notice";
import { PRIMARY_BUTTON, STEP_HEADING_CLASS } from "../../features/auth/utils/auth.utils";
import { PENDIENTE_COOKIE, isOAuthProvider, isRandomValue } from "../../features/auth/utils/oauth";

export const metadata: Metadata = {
  title: "Elegí tu nombre de usuario",
  alternates: { canonical: "/registro/usuario" },
  robots: { index: false, follow: false },
};

const NAMES = { google: "Google", discord: "Discord" } as const;

/** Último paso tras el primer ingreso con Google o Discord (R17). El pendiente vive en su cookie. */
export default async function ElegirUsuarioPage({ searchParams }: PageProps<"/registro/usuario">) {
  const proveedorParam = one((await searchParams).proveedor) ?? "";
  const provider = isOAuthProvider(proveedorParam) ? proveedorParam : null;
  const pendiente = (await cookies()).get(PENDIENTE_COOKIE)?.value;
  const vigente = isRandomValue(pendiente);

  const bar = (
    <StepBar step={{ current: 1, total: 1, label: "último paso" }}>
      {provider && (
        <span className="flex items-center gap-2 text-soft">
          <ProviderIcon provider={provider} className="size-[18px] text-ivory" />
          {NAMES[provider]} conectado
        </span>
      )}
    </StepBar>
  );

  return (
    <AuthScreen bar={bar}>
      <header className={PAGE_HEADER_CLASS}>
        <div>
          <h1 className={STEP_HEADING_CLASS}>Elegí tu nombre de usuario</h1>
          <StepIntro>Es tu nombre público en AstralMeta. Lo podés cambiar cada 30 días.</StepIntro>
        </div>
      </header>
      {vigente ? (
        <ChooseUsernameForm provider={provider} />
      ) : (
        <div className="mt-6 flex flex-col gap-5">
          <Notice tone="error">
            Pasaron más de 15 minutos o ya usaste este ingreso. Volvé a ingresar con Google o Discord.
          </Notice>
          <Link href="/ingresar" className={PRIMARY_BUTTON}>
            Ir a ingresar
          </Link>
        </div>
      )}
    </AuthScreen>
  );
}
