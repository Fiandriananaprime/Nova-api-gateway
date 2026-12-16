import { afterEach, describe, expect, it, vi } from "vitest";

const { getAccessTokenSessionMock, validateSessionMock } = vi.hoisted(() => ({
  getAccessTokenSessionMock: vi.fn(),
  validateSessionMock: vi.fn(),
}));

vi.mock("../src/database/redis.js", () => ({
  getAccessTokenSession: getAccessTokenSessionMock,
}));

vi.mock("../src/clients/auth.client.js", () => ({
  AuthClient: vi.fn().mockImplementation(() => ({
    validateSession: validateSessionMock,
    validateCsrf: vi.fn(),
  })),
}));

import {
  authenticate,
  authenticateOptional,
  authenticateSudo,
  getAccessToken,
} from "../src/middleware/auth.middleware.js";

const reply = () => {
  const sent: { statusCode?: number; body?: unknown } = {};
  return {
    sent,
    code(statusCode: number) {
      sent.statusCode = statusCode;
      return {
        send(body: unknown) {
          sent.body = body;
          return sent;
        },
      };
    },
  } as any;
};

describe("Gateway authentication middleware", () => {
  afterEach(() => {
    getAccessTokenSessionMock.mockReset();
    validateSessionMock.mockReset();
  });

  it("reads the access token from the access_token cookie", () => {
    const request = {
      cookies: { access_token: "cookie-token" },
      headers: {},
    } as any;
    expect(getAccessToken(request)).toBe("cookie-token");
  });

  it("falls back to parsing the raw Cookie header", () => {
    const request = {
      cookies: {},
      headers: { cookie: "theme=dark; access_token=raw%20token" },
    } as any;
    expect(getAccessToken(request)).toBe("raw token");
  });

  it("rejects protected requests when the session cookie is missing", async () => {
    const currentReply = reply();
    const request = { cookies: {}, headers: {} } as any;
    await expect(authenticate(request, "access")).rejects.toMatchObject({
      statusCode: 401,
      code: "UNAUTHORIZED",
      message: expect.stringContaining("Access session required"),
    });
    expect(currentReply.sent.statusCode).toBeUndefined();
  });

  it("uses the verification session purpose message for verification routes", async () => {
    const request = { cookies: {}, headers: {} } as any;
    await expect(authenticate(request, "verification")).rejects.toMatchObject({
      statusCode: 401,
      message: expect.stringContaining("Verification session required"),
    });
  });

  it("populates the request from a cached Redis session", async () => {
    getAccessTokenSessionMock.mockResolvedValue({
      userId: "user-1",
      sessionId: "session-1",
      role: "seller",
      userName: "Seller One",
    });
    const request = {
      cookies: { access_token: "token" },
      headers: {},
    } as any;

    await authenticate(request, "access");

    expect(request.userId).toBe("user-1");
    expect(request.sessionId).toBe("session-1");
    expect(request.role).toBe("seller");
    expect(request.userName).toBe("Seller One");
    expect(validateSessionMock).not.toHaveBeenCalled();
  });

  it("falls back to the auth service when Redis has no cached session", async () => {
    getAccessTokenSessionMock.mockResolvedValue(null);
    validateSessionMock.mockResolvedValue({
      userId: "user-2",
      sessionId: "session-2",
      role: "buyer",
    });
    const request = {
      cookies: { access_token: "token" },
      headers: {},
    } as any;

    await authenticate(request, "access");

    expect(validateSessionMock).toHaveBeenCalledWith("token", "access");
    expect(request.userId).toBe("user-2");
    expect(request.userName).toBeNull();
  });

  it("leaves anonymous requests unauthenticated for optional auth routes", async () => {
    const request = { cookies: {}, headers: {} } as any;
    await authenticateOptional(request, "access");
    expect(request.userId).toBeNull();
    expect(getAccessTokenSessionMock).not.toHaveBeenCalled();
  });

  it("authenticates optional sessions when a cookie is present", async () => {
    getAccessTokenSessionMock.mockResolvedValue({
      userId: "user-3",
      sessionId: "session-3",
      role: "buyer",
    });
    const request = {
      cookies: { access_token: "token" },
      headers: {},
    } as any;

    await authenticateOptional(request, "access");

    expect(request.userId).toBe("user-3");
    expect(request.sessionId).toBe("session-3");
  });

  it("rejects sudo sessions that belong to another access session", async () => {
    getAccessTokenSessionMock.mockImplementation(async (token: string) => {
      if (token === "access-token") {
        return { userId: "user-1", sessionId: "access-session", role: "seller" };
      }
      return { userId: "user-2", sessionId: "sudo-session", role: "seller" };
    });
    const request = {
      cookies: { access_token: "access-token", sudo_mode: "sudo-token" },
      headers: {},
    } as any;

    await authenticate(request, "access");
    await expect(authenticateSudo(request)).rejects.toMatchObject({
      statusCode: 401,
      message: "Sudo token does not match access session",
    });
  });

  it("accepts sudo sessions that match the access session", async () => {
    getAccessTokenSessionMock.mockResolvedValue({
      userId: "user-1",
      sessionId: "session-1",
      role: "seller",
    });
    const request = {
      cookies: { access_token: "access-token", sudo_mode: "sudo-token" },
      headers: {},
    } as any;

    await authenticate(request, "access");
    await expect(authenticateSudo(request)).resolves.toBeUndefined();
  });
});
