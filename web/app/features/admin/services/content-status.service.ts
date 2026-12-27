import "server-only";
import { redirect } from "next/navigation";
import { privateFetch } from "../../../core/services/private-api.service";
import { getSessionToken } from "../../../core/services/session.service";
import { ServiceUnavailableError } from "../../../core/utils/service-unavailable";
import type { ContentStatus } from "../interfaces/content-status.interface";
import { toContentStatus } from "../utils/content-status.adapter";

/** Estado del contenido para el panel, leído con la sesión y sin caché. */
export async function getContentStatus(): Promise<ContentStatus> {
  const token = await getSessionToken();
  if (!token) redirect("/admin/login");

  const res = await privateFetch("admin/content-status", { method: "GET", token });
  if (res?.status === 401) redirect("/admin/login");
  if (res?.status === 403) redirect("/admin/denegado");

  const body: unknown = res?.status === 200 ? await res.json().catch(() => undefined) : undefined;
  const status = toContentStatus(body);
  if (!status) throw new ServiceUnavailableError("No se pudo cargar el estado del contenido.");
  return status;
}
