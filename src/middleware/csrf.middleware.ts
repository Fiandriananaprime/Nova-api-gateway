import type { FastifyReply, FastifyRequest } from "fastify";
import { AuthClient } from "../clients/auth.client.js";
import { getAccessToken } from "./auth.middleware.js";

const authClient = new AuthClient();
const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

export const requireCsrf = async (request: FastifyRequest, reply: FastifyReply) => {
  if (safeMethods.has(request.method)) return;

  const accessToken = getAccessToken(request);
  const csrfToken = request.headers["x-csrf-token"];

  if (!accessToken) {
    return reply.code(401).send({
      error: "Access session required. Obtain its CSRF token from GET /auth/access/csrf.",
    });
  }

  if (typeof csrfToken !== "string" || csrfToken.length === 0) {
    return reply.code(403).send({
      error: "Access session CSRF token required; obtain it from GET /auth/access/csrf.",
    });
  }

  const valid = await authClient.validateCsrf(accessToken, csrfToken);

  if (!valid) {
    return reply.code(403).send({
      error: "Invalid access session CSRF token; obtain a new token from GET /auth/access/csrf.",
    });
  }
};
