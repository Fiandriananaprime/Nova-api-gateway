import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/database/redis.js", () => ({
  registerRedis: vi.fn(),
  getAccessTokenSession: vi.fn().mockResolvedValue(null),
}));

vi.mock("@Fiandriananaprime/service-core", async (importOriginal) => {
  const original = await importOriginal<typeof import("@Fiandriananaprime/service-core")>();
  return {
    ...original,
    registerMetrics: vi.fn(),
  };
});

import buildApp from "../src/app";

describe("Gateway application", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("serves health checks even when upstream service URLs are not configured", async () => {
    const app = buildApp();
    await app.ready();

    const response = await app.inject({ method: "GET", url: "/health" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: "ok" });
    await app.close();
  });

  it("exposes a version endpoint without leaking internal configuration", async () => {
    const app = buildApp();
    await app.ready();

    const response = await app.inject({ method: "GET", url: "/version" });

    expect(response.statusCode).toBe(200);
    expect(response.body).not.toContain(process.env["INTERNAL_SERVICE_TOKEN"] ?? "no-token");
    await app.close();
  });
});
