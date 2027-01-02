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
  pickLeaveCopy,
  PUBLISH_COPIES,
  type LeaveCopies,
  type LeaveGuard,
  type LeaveOptions,
  type PendingLeave,
} from "../utils/leave-guard";
import { ConfirmDialog } from "./ConfirmDialog";

/** Lo mínimo de la Navigation API: TypeScript todavía no trae sus tipos. */
interface TraverseEvent extends Event {
  navigationType: string;
  destination: { key: string; url: string };
}

interface PanelNavigation extends EventTarget {
  traverseTo(key: string): unknown;
}

interface UnsavedChangesValue {
  /** Da de alta un editor con cambios (con su propio texto de aviso, si no es el del panel); devuelve cómo darlo de baja. */
  register: (discard: () => void, copies?: LeaveCopies) => () => void;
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
  const [copies, setCopies] = useState<LeaveCopies>(PUBLISH_COPIES);
  const [guard] = useState(() => createLeaveGuard(setPending));

  const register = useCallback(
    (discard: () => void, own?: LeaveCopies) => {
      const unregister = guard.register(discard);
      setCopies(own ?? PUBLISH_COPIES);
      // Un permiso para salir vale solo para la salida confirmada, no para los cambios siguientes.
      unloadAllowed.current = false;
      allowedKey.current = null;
      setDirty(true);
      return () => {
        unregister();
        if (!guard.hasUnsaved()) {
          setDirty(false);
          setCopies(PUBLISH_COPIES);
        }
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

  const copy = pickLeaveCopy({ pending, busy: publishing, copies });

  return (
    <UnsavedChangesContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={pending !== null}
        title={copy.title}
        description={copy.description}
        confirmLabel={copy.confirmLabel}
        cancelLabel={copy.cancelLabel}
        onConfirm={guard.confirm}
        onCancel={guard.cancel}
      />
    </UnsavedChangesContext.Provider>
  );
}

/**
 * Lo llama el editor activo. `onDiscard` evita que un borrador descartado reaparezca. `copies` es el texto
 * del aviso cuando no es el del panel ("publicar"): el editor de personajes dice "guardar". Debe ser estable.
 */
export function useUnsavedChanges(
  dirty: boolean,
  onDiscard: () => void,
  publishing: boolean,
  copies?: LeaveCopies,
): void {
  const { register, setPublishing } = useUnsavedChangesContext();
  const discardRef = useRef(onDiscard);

  useLayoutEffect(() => {
    discardRef.current = onDiscard;
  }, [onDiscard]);

  useLayoutEffect(() => {
    if (!dirty) return;
    return register(() => discardRef.current(), copies);
  }, [dirty, register, copies]);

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
