import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAccess } from "../../core/services/session.service";
import { ServiceUnavailableError } from "../../core/utils/service-unavailable";
import { AuthCard } from "../../features/auth/components/AuthCard";
import { LogoutButton } from "../../features/auth/components/LogoutButton";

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
