import Fastify from "fastify";
import { describe, expect, it } from "vitest";
import { registerErrorHandler } from "../src/errors/error-handler.js";

describe("Gateway error handler", () => {
  it("maps request schema validation failures to a structured 400 response", async () => {
    const app = Fastify();
    registerErrorHandler(app);
    app.post(
      "/validation",
      {
        schema: {
          body: {
            type: "object",
            required: ["email"],
            properties: { email: { type: "string" } },
          },
        },
      },
      async () => ({ ok: true }),
    );

    const response = await app.inject({
      method: "POST",
      url: "/validation",
      payload: {},
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      error: {
        code: "VALIDATION_ERROR",
        message: "The request is invalid.",
        details: [{ field: "email" }],
      },
    });
    await app.close();
  });

  it("preserves client error codes and messages", async () => {
    const app = Fastify();
    registerErrorHandler(app);
    app.get("/forbidden", async () => {
      const error = new Error("Administrator access is required") as Error & {
        statusCode: number;
        code: string;
      };
      error.statusCode = 403;
      error.code = "FORBIDDEN";
      throw error;
    });

    const response = await app.inject({ method: "GET", url: "/forbidden" });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({
      error: { code: "FORBIDDEN", message: "Administrator access is required" },
    });
    await app.close();
  });

  it("hides unexpected error details behind a 500 response", async () => {
    const app = Fastify();
    registerErrorHandler(app);
    app.get("/boom", async () => {
      throw new Error("database password leaked");
    });

    const response = await app.inject({ method: "GET", url: "/boom" });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toMatchObject({
      error: { code: "INTERNAL_SERVER_ERROR" },
    });
    await app.close();
  });
});
