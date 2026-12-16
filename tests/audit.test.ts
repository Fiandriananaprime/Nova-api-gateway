import { afterEach, describe, expect, it, vi } from "vitest";
import { auditAdministrativeMutation } from "../src/proxy/audit.js";
import { services } from "../src/config/index.js";

const previousToken = process.env["INTERNAL_SERVICE_TOKEN"];
const previousAdminUrl = services.admin;

const restoreEnv = () => {
  if (previousToken === undefined) delete process.env["INTERNAL_SERVICE_TOKEN"];
  else process.env["INTERNAL_SERVICE_TOKEN"] = previousToken;
  services.admin = previousAdminUrl;
};

const makeRequest = (overrides: Record<string, unknown> = {}) =>
  ({
    url: "/admin/products/11111111-1111-4111-8111-111111111111",
    method: "PATCH",
    userId: "admin-1",
    userName: "Ada Admin",
    role: "admin",
    ip: "127.0.0.1",
    headers: {},
    log: { error: vi.fn() },
    ...overrides,
  }) as any;

describe("Gateway administrative audit hook", () => {
  afterEach(() => {
    restoreEnv();
    vi.unstubAllGlobals();
  });

  it("persists audited admin mutations with trusted identity and resource id", async () => {
    process.env["INTERNAL_SERVICE_TOKEN"] =
      "test-internal-service-token-with-more-than-32-bytes";
    services.admin = "http://admin.internal";
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 201 });
    vi.stubGlobal("fetch", fetchMock);

    await auditAdministrativeMutation(makeRequest(), { statusCode: 200 } as any);

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("http://admin.internal/internal/audit-logs");
    expect(init.method).toBe("POST");
    expect(init.headers["x-internal-service-token"]).toBe(
      process.env["INTERNAL_SERVICE_TOKEN"],
    );
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({
      adminId: "admin-1",
      adminName: "Ada Admin",
      action: "PATCH /admin/products/11111111-1111-4111-8111-111111111111",
      resource: "admin/products",
      resourceId: "11111111-1111-4111-8111-111111111111",
      ipAddress: "127.0.0.1",
      metadata: { actorRole: "admin", method: "PATCH", statusCode: 200 },
    });
  });

  it("skips non-admin paths, safe methods, and non-audited roles", async () => {
    services.admin = "http://admin.internal";
    process.env["INTERNAL_SERVICE_TOKEN"] =
      "test-internal-service-token-with-more-than-32-bytes";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await auditAdministrativeMutation(
      makeRequest({ url: "/admin/users", method: "GET" }),
      { statusCode: 200 } as any,
    );
    await auditAdministrativeMutation(makeRequest({ url: "/products/1" }), { statusCode: 200 } as any);
    await auditAdministrativeMutation(makeRequest({ role: "buyer" }), { statusCode: 200 } as any);
    await auditAdministrativeMutation(makeRequest({ userId: null }), { statusCode: 200 } as any);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("logs configuration and upstream errors without breaking the response", async () => {
    services.admin = undefined;
    const requestWithoutConfig = makeRequest();
    await auditAdministrativeMutation(requestWithoutConfig, { statusCode: 200 } as any);
    expect(requestWithoutConfig.log.error).toHaveBeenCalled();

    services.admin = "http://admin.internal";
    process.env["INTERNAL_SERVICE_TOKEN"] =
      "test-internal-service-token-with-more-than-32-bytes";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    const requestWithFailure = makeRequest();
    await expect(
      auditAdministrativeMutation(requestWithFailure, { statusCode: 200 } as any),
    ).resolves.toBeUndefined();
    expect(requestWithFailure.log.error).toHaveBeenCalled();
  });
});
