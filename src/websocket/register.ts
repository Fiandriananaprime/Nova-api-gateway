import websocket from "@fastify/websocket";
import type { FastifyInstance } from "fastify";

export function registerWebSocket(app: FastifyInstance) {
  app.register(websocket, {
    options: {
      maxPayload: 1024 * 1024,
    },
  });
}