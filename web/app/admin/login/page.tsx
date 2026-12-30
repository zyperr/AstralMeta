import { redirect } from "next/navigation";

/** Ingreso unificado (R19): los admins entran por /ingresar y vuelven al panel. */
export default function LoginPage(): never {
  redirect("/ingresar?next=/admin");
}
