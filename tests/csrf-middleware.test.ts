import { afterEach, describe, expect, it, vi } from "vitest";

const { validateCsrfMock } = vi.hoisted(() => ({
  validateCsrfMock: vi.fn(),
}));

vi.mock("../src/clients/auth.client.js", () => ({
  AuthClient: vi.fn().mockImplementation(() => ({
    validateCsrf: validateCsrfMock,
    validateSession: vi.fn(),
  })),
}));

import { requireCsrf } from "../src/middleware/csrf.middleware.js";

const makeReply = () => {
  const state: { statusCode?: number; body?: unknown; submitted?: boolean } = {};
  const reply = {
    state,
    code(statusCode: number) {
      state.statusCode = statusCode;
      return {
        send(body: unknown) {
          state.body = body;
          state.submitted = true;
          return reply;
        },
      };
    },
  };
  return reply as any;
};

describe("Gateway CSRF middleware", () => {
  afterEach(() => {
    validateCsrfMock.mockReset();
  });

  it("skips verification for safe HTTP methods", async () => {
    const reply = makeReply();
    for (const method of ["GET", "HEAD", "OPTIONS"]) {
      await requireCsrf(
        { method, headers: {}, cookies: {} } as any,
        reply,
      );
    }
    expect(validateCsrfMock).not.toHaveBeenCalled();
    expect(reply.state.submitted).toBeUndefined();
  });

  it("rejects unsafe requests without an access session", async () => {
    const reply = makeReply();
    await requireCsrf(
      { method: "POST", headers: { "x-csrf-token": "csrf" }, cookies: {} } as any,
      reply,
    );
    expect(reply.state.statusCode).toBe(401);
    expect(reply.state.body).toEqual({
      error: "Access session required. Obtain its CSRF token from GET /auth/access/csrf.",
    });
  });

  it("rejects unsafe requests without a CSRF header", async () => {
    const reply = makeReply();
    await requireCsrf(
      { method: "POST", headers: {}, cookies: { access_token: "token" } } as any,
      reply,
    );
    expect(reply.state.statusCode).toBe(403);
    expect(validateCsrfMock).not.toHaveBeenCalled();
  });

  it("rejects an invalid CSRF token", async () => {
    validateCsrfMock.mockResolvedValue(false);
    const reply = makeReply();
    await requireCsrf(
      {
        method: "PATCH",
        headers: { "x-csrf-token": "wrong" },
        cookies: { access_token: "token" },
      } as any,
      reply,
    );
    expect(validateCsrfMock).toHaveBeenCalledWith("token", "wrong");
    expect(reply.state.statusCode).toBe(403);
    expect(reply.state.body).toMatchObject({
      error: expect.stringContaining("Invalid access session CSRF token"),
    });
  });

  it("allows an unsafe request with a valid CSRF token", async () => {
    validateCsrfMock.mockResolvedValue(true);
    const reply = makeReply();
    await requireCsrf(
      {
        method: "DELETE",
        headers: { "x-csrf-token": "good" },
        cookies: { access_token: "token" },
      } as any,
      reply,
    );
    expect(validateCsrfMock).toHaveBeenCalledWith("token", "good");
    expect(reply.state.submitted).toBeUndefined();
  });
});
