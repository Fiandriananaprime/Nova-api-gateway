import Fastify from "fastify";
import pino from "pino";
import { describe, expect, it } from "vitest";
import { registerObservability } from "../src/plugins/observability.js";

type LogRecord = Record<string, unknown> & { msg?: string };

function buildCapturingApp() {
  const events: LogRecord[] = [];
  const logger = pino(
    { level: "info" },
    {
      write(line: string) {
        events.push(JSON.parse(line));
      },
    },
  );
  const app = Fastify({ loggerInstance: logger });
  registerObservability(app);
  return { app, events };
}

describe("Gateway request observability", () => {
  it("logs request start and completion with method, url, and status code", async () => {
    const { app, events } = buildCapturingApp();
    app.get("/health", async () => ({ status: "ok" }));

    const response = await app.inject({
      method: "GET",
      url: "/health",
      headers: { "user-agent": "vitest-agent" },
    });

    expect(response.statusCode).toBe(200);
    const started = events.find((event) => event.msg === "request started");
    const completed = events.find((event) => event.msg === "request completed");
    expect(started).toMatchObject({
      method: "GET",
      url: "/health",
      userAgent: "vitest-agent",
    });
    expect(completed).toMatchObject({
      method: "GET",
      url: "/health",
      statusCode: 200,
    });
    expect(typeof completed?.durationMs).toBe("number");
    await app.close();
  });

  it("records the real response status for errors", async () => {
    const { app, events } = buildCapturingApp();
    app.get("/forbidden", async (_request, reply) => reply.code(403).send({ error: "no" }));

    const response = await app.inject({ method: "GET", url: "/forbidden" });

    expect(response.statusCode).toBe(403);
    const completed = events.find((event) => event.msg === "request completed");
    expect(completed?.statusCode).toBe(403);
    await app.close();
  });
});
