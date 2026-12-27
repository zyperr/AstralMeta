import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAccess } from "../../core/services/session.service";
import { ServiceUnavailableError } from "../../core/utils/service-unavailable";
import { AuthCard } from "../../features/auth/components/AuthCard";
import { LoginForm } from "../../features/auth/components/LoginForm";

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
