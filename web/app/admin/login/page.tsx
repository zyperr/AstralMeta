import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "../../features/auth/components/AuthCard";
import { LoginForm } from "../../features/auth/components/LoginForm";
import { getAccess } from "../../features/auth/services/session.service";
import { ServiceUnavailableError } from "../../features/auth/utils/auth.errors";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default async function LoginPage() {
  const access = await getAccess();
  if (access.status === "admin") redirect("/admin");
  if (access.status === "denied") redirect("/admin/denegado");
  if (access.status === "unavailable") throw new ServiceUnavailableError();

  return (
    <AuthCard title="Iniciar sesión">
      <p className="text-mute">Acceso para administradores.</p>
      <LoginForm />
    </AuthCard>
  );
}
