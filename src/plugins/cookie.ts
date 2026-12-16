import cookie from "@fastify/cookie";
import type { FastifyInstance } from "fastify";
import { env } from "../config/index.js";

export function registerCookie(app: FastifyInstance) {
  app.register(cookie, {
    secret: env.cookieSecret,
  });
}