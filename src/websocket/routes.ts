import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type WebSocket from "ws";

import { services } from "../config/index.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { proxyWebSocket } from "./proxy.js";

const authenticateAdmin = async (request: FastifyRequest, reply: FastifyReply) => {
  await authenticate(request);
  if (!["admin", "super_admin"].includes(request.role ?? "")) {
    return reply.code(403).send({ error: "Administrator access is required" });
  }
};

const identityHeaders = (request: FastifyRequest): Record<string, string> => {
  if (!request.userId || !request.role) {
    throw new Error("Authenticated WebSocket identity is missing");
  }
  return {
    "x-user-id": request.userId,
    "x-user-role": request.role,
    ...(request.sessionId ? { "x-session-id": request.sessionId } : {}),
    ...(request.userName ? { "x-user-name": request.userName } : {}),
  };
};

export function websocketRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>(
    "/ws/orders/:id",
    {
      websocket: true,
      preHandler: (request) => authenticate(request),
    },
    (socket, request) => {
      const upstream = services.order;

      if (!upstream) {
        socket.close(1011, "Order service unavailable");
        return;
      }

      proxyWebSocket(
        socket as WebSocket,
        `${upstream}/ws/orders/${request.params.id}`,
        identityHeaders(request),
      );
    },
  );

  app.get<{ Params: { id: string } }>(
    "/ws/orders/:id/tracking",
    {
      websocket: true,
      preHandler: (request) => authenticate(request),
    },
    (socket, request) => {
      const upstream = services.delivery;

      if (!upstream) {
        socket.close(1011, "Delivery service unavailable");
        return;
      }

      proxyWebSocket(
        socket as WebSocket,
        `${upstream}/ws/orders/${request.params.id}/tracking`,
        identityHeaders(request),
      );
    },
  );

  app.get<{ Params: { id: string } }>(
    "/ws/admin/orders/:id/tracking",
    {
      websocket: true,
      preHandler: authenticateAdmin,
    },
    (socket, request) => {
      const upstream = services.delivery;

      if (!upstream) {
        socket.close(1011, "Delivery service unavailable");
        return;
      }

      proxyWebSocket(
        socket as WebSocket,
        `${upstream}/ws/admin/orders/${request.params.id}/tracking`,
        identityHeaders(request),
      );
    },
  );

  app.get(
    "/ws/notifications",
    {
      websocket: true,
      preHandler: (request) => authenticate(request),
    },
    (socket, request) => {
      const upstream = services.notification;

      if (!upstream) {
        socket.close(1011, "Notification service unavailable");
        return;
      }

      proxyWebSocket(
        socket as WebSocket,
        `${upstream}/ws/notifications`,
        identityHeaders(request),
      );
    },
  );
}
