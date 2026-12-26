import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// NO es un control de acceso: cada página y Server Action verifica la sesión por su cuenta.
export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
