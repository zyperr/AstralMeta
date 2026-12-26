import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "../../features/auth/components/AuthCard";
import { LogoutButton } from "../../features/auth/components/LogoutButton";
import { getAccess } from "../../features/auth/services/session.service";
import { ServiceUnavailableError } from "../../features/auth/utils/auth.errors";

export const metadata: Metadata = { title: "Acceso denegado" };

export default async function DeniedPage() {
  const access = await getAccess();
  if (access.status === "anonymous") redirect("/admin/login");
  if (access.status === "admin") redirect("/admin");
  if (access.status === "unavailable") throw new ServiceUnavailableError();

  return (
    <AuthCard title="No tienes permisos de administrador">
      <p className="text-mute">
        Sesión iniciada como{" "}
        <span className="font-semibold wrap-anywhere text-ivory">{access.user.email}</span>
      </p>
      <LogoutButton />
    </AuthCard>
  );
}
