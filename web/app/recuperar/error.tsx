"use client";

import { AuthRouteError } from "../features/auth/components/AuthRouteStates";

// retry (y no reset) vuelve a pedir los datos al servidor antes de renderizar.
export default function RouteErrorPage({ retry }: { error: Error; retry: () => void }) {
  return <AuthRouteError retry={retry} />;
}
