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
import {
  createLeaveGuard,
  guardNavigation,
  type LeaveGuard,
  type LeaveOptions,
  type PendingLeave,
} from "../utils/leave-guard";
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
  description: "Se está publicando. Si salís ahora, puede que se guarde o no.",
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

interface UnsavedChangesValue {
  /** Da de alta un editor con cambios; devuelve cómo darlo de baja. */
  register: (discard: () => void) => () => void;
  setPublishing: (publishing: boolean) => void;
  hasUnsaved: () => boolean;
  confirmLeave: (action: () => void, options?: LeaveOptions) => void;
  allowUnload: () => void;
  guard: LeaveGuard;
}

const UnsavedChangesContext = createContext<UnsavedChangesValue | null>(null);

function useUnsavedChangesContext(): UnsavedChangesValue {
  const context = useContext(UnsavedChangesContext);
  if (!context) throw new Error("Falta <UnsavedChangesProvider> en el layout raíz.");
  return context;
}

/** Va en el layout raíz: la confirmación cubre todo el sitio, no solo el panel. */
export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const unloadAllowed = useRef(false);
  const allowedKey = useRef<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [pending, setPending] = useState<PendingLeave | null>(null);
  const [guard] = useState(() => createLeaveGuard(setPending));

  const register = useCallback(
    (discard: () => void) => {
      const unregister = guard.register(discard);
      // Un permiso para salir vale solo para la salida confirmada, no para los cambios siguientes.
      unloadAllowed.current = false;
      allowedKey.current = null;
      setDirty(true);
      return () => {
        unregister();
        if (!guard.hasUnsaved()) setDirty(false);
      };
    },
    [guard],
  );

  const hasUnsaved = guard.hasUnsaved;
  const allowUnload = useCallback(() => {
    unloadAllowed.current = true;
  }, []);
  const confirmLeave = guard.request;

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
    () => ({ register, setPublishing, hasUnsaved, confirmLeave, allowUnload, guard }),
    [register, hasUnsaved, confirmLeave, allowUnload, guard],
  );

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
        onConfirm={guard.confirm}
        onCancel={guard.cancel}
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
  const { confirmLeave, allowUnload, hasUnsaved } = useUnsavedChangesContext();
  return { confirmLeave, allowUnload, hasUnsaved };
}

type GuardedLinkProps = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

/** `next/link` que pide confirmación si hay cambios sin publicar. */
export function GuardedLink({ href, onNavigate, replace, scroll, ...props }: GuardedLinkProps) {
  const router = useRouter();
  const { guard } = useUnsavedChangesContext();

  return (
    <Link
      {...props}
      href={href}
      replace={replace}
      scroll={scroll}
      onNavigate={(event) => {
        onNavigate?.(event);
        guardNavigation(guard, event, () => router[replace ? "replace" : "push"](href, { scroll }));
      }}
    />
  );
}
