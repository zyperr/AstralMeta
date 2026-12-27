import { describe, expect, it, vi } from "vitest";

vi.mock("../services/publish.service", () => ({ publishContent: vi.fn() }));

import type { PublishRequest } from "../interfaces/publish.interface";
import { publishContent } from "../services/publish.service";
import { publishContentAction } from "./publish.actions";

describe("publishContentAction", () => {
  it("delega en el servicio", async () => {
    const request: PublishRequest = {
      target: { kind: "summary", characterId: 1 },
      version: "0".repeat(64),
      body: { patch: "3.8", pros: [], cons: [] },
    };
    vi.mocked(publishContent).mockResolvedValue({ status: "conflict" });

    expect(await publishContentAction(request)).toEqual({ status: "conflict" });
    expect(publishContent).toHaveBeenCalledWith(request);
  });
});
