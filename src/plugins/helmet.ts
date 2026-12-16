import helmet from "@fastify/helmet";
import type { FastifyInstance } from "fastify";

export function registerHelmet(app: FastifyInstance) {
  app.register(helmet);
}