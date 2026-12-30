import type { ReactNode } from "react";
import type { NoticeTone } from "../utils/auth.errors";
import { InfoIcon, OkIcon, WarnIcon } from "./AuthIcons";

const TONE: Record<NoticeTone, { border: string; icon: ReactNode }> = {
  info: { border: "border-brass", icon: <InfoIcon className="mt-0.5 size-4 text-brass" /> },
  ok: { border: "border-brass", icon: <OkIcon className="mt-0.5 size-4 text-brass" /> },
  error: { border: "border-error", icon: <WarnIcon className="mt-0.5 size-4 text-error" /> },
};

const LABEL: Record<NoticeTone, string> = { info: "Aviso:", ok: "Listo:", error: "Error:" };

interface NoticeProps {
  tone: NoticeTone;
  children: ReactNode;
  id?: string;
}

/** Aviso de página: ícono, texto y borde. El error nunca se distingue solo por el color. */
export function Notice({ tone, children, id }: NoticeProps) {
  const { border, icon } = TONE[tone];
  return (
    <p
      id={id}
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 border-l-2 ${border} bg-hull-2 px-3 py-2.5 text-sm leading-normal text-ivory`}
    >
      {icon}
      <span>
        <span className="sr-only">{LABEL[tone]} </span>
        {children}
      </span>
    </p>
  );
}

type FieldTone = "error" | "ok" | "info" | "pending";

interface FieldMessageProps {
  tone: FieldTone;
  id?: string;
  children: ReactNode;
  live?: boolean;
}

/** Mensaje bajo un campo, enlazado con aria-describedby. */
export function FieldMessage({ tone, id, children, live = false }: FieldMessageProps) {
  const icon =
    tone === "error" ? (
      <WarnIcon className="mt-0.5 size-3.5 text-error" />
    ) : tone === "ok" ? (
      <OkIcon className="mt-0.5 size-3.5 text-brass" />
    ) : tone === "info" ? (
      <InfoIcon className="mt-0.5 size-3.5 text-mute" />
    ) : (
      <span aria-hidden="true" className="mt-1 inline-block size-3 shrink-0 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin" />
    );
  return (
    <p
      id={id}
      aria-live={live ? "polite" : undefined}
      className={`flex items-start gap-1.5 text-[13px] leading-[1.45] font-medium ${
        tone === "error" ? "text-ivory" : tone === "ok" ? "text-soft" : "text-mute"
      }`}
    >
      {icon}
      <span>{children}</span>
    </p>
  );
}
