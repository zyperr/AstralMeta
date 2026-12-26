import type { Metadata } from "next";
import { AuthCard } from "../features/auth/components/AuthCard";
import { LogoutButton } from "../features/auth/components/LogoutButton";
import { requireAdmin } from "../features/auth/services/session.service";

export const metadata: Metadata = { title: "Administración" };

export default async function AdminPage() {
  const user = await requireAdmin();

  return (
    <AuthCard title="Administración">
      <p className="text-mute">
        Sesión iniciada como{" "}
        <span className="font-semibold wrap-anywhere text-ivory">{user.email}</span>
      </p>
      <LogoutButton />
    </AuthCard>
  );
}
