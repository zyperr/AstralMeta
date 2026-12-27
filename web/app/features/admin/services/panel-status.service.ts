import "server-only";
import { cache } from "react";
import { requireAdmin } from "../../../core/services/session.service";
import { getContentStatus } from "./content-status.service";

/** Una sola lectura por petición, compartida entre generateMetadata y la página. */
export const getPanelStatus = cache(async () => {
  await requireAdmin();
  return getContentStatus();
});
