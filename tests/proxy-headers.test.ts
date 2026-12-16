import { afterEach, describe, expect, it } from "vitest";
import { rewriteProxyRequestHeaders } from "../src/proxy/headers.js";

const previousToken = process.env["INTERNAL_SERVICE_TOKEN"];

afterEach(() => {
  if (previousToken === undefined) delete process.env["INTERNAL_SERVICE_TOKEN"];
  else process.env["INTERNAL_SERVICE_TOKEN"] = previousToken;
});

describe("Gateway proxy service identity", () => {
  it("replaces client-supplied identity and service tokens for Admin Service", () => {
    const request = {
      userId: "verified-user",
      role: "super_admin",
      userName: "Verified Admin",
      headers: { "x-store-id": "verified-store" },
    } as any;

    const headers = rewriteProxyRequestHeaders(
      "admin",
      request,
      {
        "x-user-id": "attacker-user",
        "x-user-role": "buyer",
        "x-internal-service-token": "attacker-token",
      },
      "server-side-shared-token",
    );

    expect(headers["x-user-id"]).toBe("verified-user");
    expect(headers["x-user-role"]).toBe("super_admin");
    expect(headers["x-user-name"]).toBe("Verified Admin");
    expect(headers["x-store-id"]).toBe("verified-store");
    expect(headers["x-internal-service-token"]).toBe("server-side-shared-token");
  });

  it("fails closed when the Admin Service token is not configured", () => {
    const request = { headers: {} } as any;
    expect(() => rewriteProxyRequestHeaders("admin", request, {}, undefined))
      .toThrow("INTERNAL_SERVICE_TOKEN is required for Gateway-to-Admin requests");
  });

  it("does not forward client-supplied internal tokens to other services", () => {
    const request = {
      userId: "verified-user",
      role: "buyer",
      headers: {},
    } as any;

    const headers = rewriteProxyRequestHeaders(
      "user",
      request,
      { "x-internal-service-token": "attacker-token" },
      "server-side-shared-token",
    );

    expect(headers["x-internal-service-token"]).toBeUndefined();
    expect(headers["x-user-id"]).toBe("verified-user");
  });
});
