import { PAGE_HEADER_CLASS } from "../../../core/components/filters/PageHeader";
import { SkyOrbits } from "../../../core/components/SkyOrbits";
import type { Notice as NoticeData } from "../utils/auth.errors";
import { OkIcon } from "./AuthIcons";
import { StepBar } from "./AuthScreen";
import { LoginForm } from "./LoginForm";
import { Notice } from "./Notice";
import { OrSeparator, ProviderButtons } from "./ProviderButtons";

interface LoginScreenProps {
  notice: NoticeData | null;
  next: string | null;
}

/** `/ingresar` (R19): Google y Discord primero, después email y contraseña (dirección 02). */
export function LoginScreen({ notice, next }: LoginScreenProps) {
  return (
    <div className="relative isolate flex flex-1 flex-col overflow-clip">
      <SkyOrbits />
      <div className="sm:hidden">
        <StepBar back={{ label: "Volver", href: "/" }} />
      </div>
      <main className="mx-auto grid w-full max-w-[1280px] flex-1 md:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
        <section className="px-4 pt-6 md:px-12 md:py-20 lg:px-20">
          <span className="slant inline-block bg-brass px-3.5 py-1.5 text-xs font-semibold text-void">
            Jugadores y administradores
          </span>
          <header className={`${PAGE_HEADER_CLASS} mt-5 max-w-[560px]`}>
            <h1 className="font-display text-[clamp(1.8rem,6vw,2.9rem)] leading-[1.1] font-semibold tracking-[-0.02em]">
              Ingresá a AstralMeta
            </h1>
          </header>
          <p className="mt-6 hidden max-w-[52ch] text-[17px] leading-relaxed text-soft md:block">
            Un solo ingreso para todos. Con Google o Discord guardamos solo tu email y el identificador del proveedor:
            ni tu nombre, ni tu foto, ni tus tokens.
          </p>
          <ul className="mt-6 hidden gap-3 text-[15px] text-soft md:grid">
            <li className="flex gap-2.5">
              <OkIcon className="mt-1 size-[18px] text-brass" />
              Sesión de 8 horas, o 30 días con “Recordarme”.
            </li>
            <li className="flex gap-2.5">
              <OkIcon className="mt-1 size-[18px] text-brass" />
              Podés vincular varios métodos desde tu cuenta.
            </li>
          </ul>
        </section>
        <section
          aria-label="Formas de ingresar"
          className="flex min-w-0 flex-col gap-5 px-4 pt-6 pb-16 md:border-l md:border-line md:bg-hull md:px-12 md:py-14"
        >
          {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
          <ProviderButtons />
          <OrSeparator>o con tu email</OrSeparator>
          <LoginForm next={next} />
        </section>
      </main>
    </div>
  );
}
