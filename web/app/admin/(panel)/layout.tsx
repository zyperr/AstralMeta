import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PanelHeader } from "../../features/admin/components/PanelHeader";
import { UnsavedChangesProvider } from "../../features/admin/components/UnsavedChanges";
import { logoutAction } from "../../features/auth/actions/auth.actions";

export const metadata: Metadata = {
  title: { template: "%s | Panel AstralMeta", default: "Panel AstralMeta" },
};

// NO es un control de acceso: cada página y Server Action verifica la sesión por su cuenta.
export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <UnsavedChangesProvider>
      <PanelHeader logoutAction={logoutAction} />
      <div id="contenido" className="flex flex-1 flex-col">
        {children}
      </div>
    </UnsavedChangesProvider>
  );
}
