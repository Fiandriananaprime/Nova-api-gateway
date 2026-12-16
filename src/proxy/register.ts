import type { FastifyInstance } from "fastify";
import proxy from "@fastify/http-proxy";
import { services } from "../config/index.js";
import { proxyRoutes } from "./routes.js";
import {
  authenticate,
  authenticateOptional,
  authenticateSudo,
} from "../middleware/auth.middleware.js";
import { requireCsrf } from "../middleware/csrf.middleware.js";
import { auditAdministrativeMutation } from "./audit.js";

const API_PREFIX = "/api";

export const registerProxies = async (app: FastifyInstance) => {
  app.addHook("onResponse", auditAdministrativeMutation);

  for (const route of proxyRoutes) {
    const upstream = services[route.service];

    if (!upstream) {
      app.log.warn(
        {
          service: route.service,
          prefix: route.prefix,
        },
        "Skipping proxy registration because service URL is not configured"
      );
      continue;
    }

    await app.register(proxy, {
      upstream,
      prefix: route.prefix,
      rewritePrefix: route.rewritePrefix ?? `${API_PREFIX}${route.prefix}`,
      replyOptions: {
        rewriteRequestHeaders: (request, headers) => {
          const forwardedHeaders = { ...headers };
          delete forwardedHeaders["x-user-id"];
          delete forwardedHeaders["x-user-role"];
          delete forwardedHeaders["x-user-name"];

          if (request.userId) {
            forwardedHeaders["x-user-id"] = request.userId;
          }

          if (request.role) {
            forwardedHeaders["x-user-role"] = request.role;
          }

          if (request.userName) {
            forwardedHeaders["x-user-name"] = request.userName;
          }

          const storeId = request.headers["x-store-id"];
          delete forwardedHeaders["x-store-id"];

          if (typeof storeId === "string") {
            forwardedHeaders["x-store-id"] = storeId;
          }

          return forwardedHeaders;
        },
      },
      preHandler: route.optionalAuth
        ? (request, reply) =>
            authenticateOptional(request, route.authPurpose ?? "access")
        : route.public
          ? route.publicMethods
            ? async (request, reply) => {
                if (route.publicMethods?.includes(request.method)) return;
                await authenticate(request, route.authPurpose ?? "access");
                if (reply.sent) return;
                if (route.csrf) await requireCsrf(request, reply);
              }
            : undefined
          : route.csrf
            ? async (request, reply) => {
                await authenticate(request, route.authPurpose ?? "access");
                if (reply.sent) return;
                if (
                  route.sudo ||
                  route.sudoMethods?.includes(request.method)
                ) {
                  await authenticateSudo(request);
                }
                if (reply.sent) return;
                await requireCsrf(request, reply);
              }
            : (request, reply) =>
                authenticate(request, route.authPurpose ?? "access"),
    });
  }
};