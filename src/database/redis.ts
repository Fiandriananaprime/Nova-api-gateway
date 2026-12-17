import { createClient } from "redis";
import type { FastifyInstance } from "fastify";
import { UserRole } from "../middleware/auth.middleware.js";

export type AuthPurpose = "access" | "verification" | "sudo";

const redis = createClient({
  url: process.env["REDIS_URL"] ?? "redis://localhost:6379",
});

redis.on("error", (error) => {
  console.error("Gateway Redis error:", error);
});

export const registerRedis = (app: FastifyInstance) => {
  app.addHook("onReady", async () => {
    if (!redis.isOpen) await redis.connect();
  });

  app.addHook("onClose", async () => {
    if (redis.isOpen) await redis.quit();
  });
};

export const getAccessTokenSession = async (
  token: string,
  purpose: AuthPurpose,
): Promise<{ userId: string; sessionId: string; role: UserRole; userName?: string } | null> => {
  try {
    const value = await redis.get(`${purpose}_token:${token}`);
    return value
      ? (JSON.parse(value) as { userId: string; sessionId: string; role: UserRole; userName?: string })
      : null;
  } catch (cause) {
    const error = new Error("Authentication store unavailable", { cause }) as Error & {
      statusCode: number;
      code: string;
    };
    error.statusCode = 503;
    error.code = "AUTH_STORE_UNAVAILABLE";
    throw error;
  }
};
