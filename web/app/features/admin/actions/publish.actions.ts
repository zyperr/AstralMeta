"use server";

import type { PublishRequest, PublishResult } from "../interfaces/publish.interface";
import { publishContent } from "../services/publish.service";

// La sesión y el pedido se comprueban en el servicio: esta acción se puede invocar con un POST directo.
export async function publishContentAction(request: PublishRequest): Promise<PublishResult> {
  return publishContent(request);
}
