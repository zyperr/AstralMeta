"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { ConfirmDialog, type ConfirmCopy } from "./ConfirmDialog";

const LEAVE_COPY: ConfirmCopy = {
  title: "¿Salir sin publicar?",
  description: "Los cambios de esta pantalla se pierden.",
  confirmLabel: "Salir sin publicar",
  cancelLabel: "Seguir editando",
};

/** Mientras se publica no se sabe si los cambios se guardan: el aviso no puede decir que se pierden. */
const PUBLISHING_COPY: ConfirmCopy = {
  title: "¿Salir mientras se publica?",
  description: "Se está publicando. Si sales ahora, puede que se guarde o no.",
  confirmLabel: "Salir igual",
  cancelLabel: "Seguir editando",
};

/** Lo mínimo de la Navigation API: TypeScript todavía no trae sus tipos. */
interface TraverseEvent extends Event {
  navigationType: string;
  destination: { key: string; url: string };
}

interface PanelNavigation extends EventTarget {
  traverseTo(key: string): unknown;
}

interface LeaveOptions {
  copy?: ConfirmCopy;
  /** Para acciones que pueden fallar y dejan la pantalla abierta: confirmar no descarta. */
  keepDraft?: boolean;
}

interface UnsavedChangesValue {
  /** Da de alta un editor con cambios; devuelve cómo darlo de baja. */
  register: (discard: () => void) => () => void;
  setPublishing: (publishing: boolean) => void;
  hasUnsaved: () => boolean;
  confirmLeave: (action: () => void, options?: LeaveOptions) => void;
  allowUnload: () => void;
}

const UnsavedChangesContext = createContext<UnsavedChangesValue | null>(null);

function useUnsavedChangesContext(): UnsavedChangesValue {
  const context = useContext(UnsavedChangesContext);
  if (!context) throw new Error("Falta <UnsavedChangesProvider> en el panel.");
  return context;
}

export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const editors = useRef(new Set<() => void>());
  const unloadAllowed = useRef(false);
  const allowedKey = useRef<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [pending, setPending] = useState<(LeaveOptions & { action: () => void }) | null>(null);

  const register = useCallback((discard: () => void) => {
    editors.current.add(discard);
    // Un permiso para salir vale solo para la salida confirmada, no para los cambios siguientes.
    unloadAllowed.current = false;
    allowedKey.current = null;
    setDirty(true);
    return () => {
      editors.current.delete(discard);
      if (editors.current.size > 0) return;
      setDirty(false);
      setPending(null);
    };
  }, []);

  const hasUnsaved = useCallback(() => editors.current.size > 0, []);
  const allowUnload = useCallback(() => {
    unloadAllowed.current = true;
  }, []);
  const confirmLeave = useCallback((action: () => void, options?: LeaveOptions) => {
    if (editors.current.size === 0) action();
    else setPending({ ...options, action });
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (!unloadAllowed.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Next no permite bloquear atrás/adelante. Donde no hay Navigation API, o el navegador no deja
  // cancelar el recorrido, se sale sin aviso: es un límite conocido.
  useEffect(() => {
    const navigation = (window as Window & { navigation?: PanelNavigation }).navigation;
    if (!dirty || !navigation) return;
    const onNavigate = (event: Event) => {
      const { navigationType, cancelable, destination } = event as TraverseEvent;
      if (navigationType !== "traverse" || !cancelable) return;
      if (destination.key === allowedKey.current) {
        allowedKey.current = null;
        return;
      }
      // Volver desde un ancla de la misma pantalla no pierde nada.
      const target = new URL(destination.url);
      if (target.pathname === location.pathname && target.search === location.search) return;
      event.preventDefault();
      confirmLeave(() => {
        allowedKey.current = destination.key;
        navigation.traverseTo(destination.key);
      });
    };
    navigation.addEventListener("navigate", onNavigate);
    return () => navigation.removeEventListener("navigate", onNavigate);
  }, [dirty, confirmLeave]);

  const value = useMemo<UnsavedChangesValue>(
    () => ({ register, setPublishing, hasUnsaved, confirmLeave, allowUnload }),
    [register, hasUnsaved, confirmLeave, allowUnload],
  );

  const confirm = () => {
    if (!pending) return;
    setPending(null);
    if (!pending.keepDraft) editors.current.forEach((discard) => discard());
    pending.action();
  };

  const copy = pending?.copy ?? (publishing ? PUBLISHING_COPY : LEAVE_COPY);
  const description = publishing ? PUBLISHING_COPY.description : copy.description;

  return (
    <UnsavedChangesContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={pending !== null}
        title={copy.title}
        description={description}
        confirmLabel={copy.confirmLabel}
        cancelLabel={copy.cancelLabel}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </UnsavedChangesContext.Provider>
  );
}

/** Lo llama el editor activo. `onDiscard` evita que un borrador descartado reaparezca. */
export function useUnsavedChanges(
  dirty: boolean,
  onDiscard: () => void,
  publishing: boolean,
): void {
  const { register, setPublishing } = useUnsavedChangesContext();
  const discardRef = useRef(onDiscard);

  useLayoutEffect(() => {
    discardRef.current = onDiscard;
  }, [onDiscard]);

  useLayoutEffect(() => {
    if (!dirty) return;
    return register(() => discardRef.current());
  }, [dirty, register]);

  useLayoutEffect(() => {
    if (!publishing) return;
    setPublishing(true);
    return () => setPublishing(false);
  }, [publishing, setPublishing]);
}

export function useLeaveGuard() {
  const { confirmLeave, allowUnload } = useUnsavedChangesContext();
  return { confirmLeave, allowUnload };
}

type PanelLinkProps = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

/** `next/link` que pide confirmación si hay cambios sin publicar. */
export function PanelLink({ href, onNavigate, replace, scroll, ...props }: PanelLinkProps) {
  const router = useRouter();
  const { hasUnsaved, confirmLeave } = useUnsavedChangesContext();

  return (
    <Link
      {...props}
      href={href}
      replace={replace}
      scroll={scroll}
      onNavigate={(event) => {
        onNavigate?.(event);
        if (!hasUnsaved()) return;
        event.preventDefault();
        confirmLeave(() => router[replace ? "replace" : "push"](href, { scroll }));
      }}
    />
  );
}
