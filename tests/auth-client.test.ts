import { afterEach, describe, expect, it, vi } from "vitest";

const { postMock } = vi.hoisted(() => ({ postMock: vi.fn() }));

vi.mock("../src/clients/axios.js", () => ({
  http: { post: postMock },
}));

const previousToken = process.env["INTERNAL_SERVICE_TOKEN"];
const strongToken = "test-internal-service-token-with-more-than-32-bytes";

const restoreToken = () => {
  if (previousToken === undefined) delete process.env["INTERNAL_SERVICE_TOKEN"];
  else process.env["INTERNAL_SERVICE_TOKEN"] = previousToken;
};

describe("Gateway AuthClient", () => {
  afterEach(() => {
    restoreToken();
    postMock.mockReset();
  });

  it("sends a strong internal service header when validating a session", async () => {
    process.env["INTERNAL_SERVICE_TOKEN"] = strongToken;
    postMock.mockResolvedValue({
      data: { userId: "user-1", sessionId: "session-1", role: "buyer" },
    });
    const { AuthClient } = await import("../src/clients/auth.client.js");
    const client = new AuthClient();

    const session = await client.validateSession("token", "access");

    expect(postMock).toHaveBeenCalledWith(
      expect.stringContaining("/internal/validate"),
      { access_token: "token", purpose: "access" },
      { headers: { "x-internal-service-token": strongToken } },
    );
    expect(session.userId).toBe("user-1");
  });

  it("fails closed when the internal service token is missing or weak", async () => {
    process.env["INTERNAL_SERVICE_TOKEN"] = "short";
    const { AuthClient } = await import("../src/clients/auth.client.js");
    const client = new AuthClient();

    await expect(client.validateSession("token")).rejects.toThrow(
      "A high-entropy INTERNAL_SERVICE_TOKEN is required for gateway-to-auth calls",
    );
    expect(postMock).not.toHaveBeenCalled();
  });

  it("returns true only when the auth service explicitly reports a valid CSRF token", async () => {
    process.env["INTERNAL_SERVICE_TOKEN"] = strongToken;
    const { AuthClient } = await import("../src/clients/auth.client.js");
    const client = new AuthClient();

    postMock.mockResolvedValueOnce({ data: { valid: true } });
    await expect(client.validateCsrf("access", "csrf")).resolves.toBe(true);

    postMock.mockResolvedValueOnce({ data: { valid: false } });
    await expect(client.validateCsrf("access", "csrf")).resolves.toBe(false);

    postMock.mockResolvedValueOnce({ data: {} });
    await expect(client.validateCsrf("access", "csrf")).resolves.toBe(false);
  });
});
