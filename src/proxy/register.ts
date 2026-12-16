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
import { rewriteProxyRequestHeaders } from "./headers.js";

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
        rewriteRequestHeaders: (request, headers) =>
          rewriteProxyRequestHeaders(route.service, request as any, headers),
      },
      preHandler: route.optionalAuth
        ? (request) =>
            authenticateOptional(request as any, route.authPurpose ?? "access")
        : route.public
          ? route.publicMethods
            ? async (request, reply) => {
                if (route.publicMethods?.includes(request.method)) return;
                await authenticate(request as any, route.authPurpose ?? "access");
                if (reply.sent) return;
                if (route.csrf) await requireCsrf(request as any, reply);
              }
            : undefined
          : route.csrf
            ? async (request, reply) => {
                await authenticate(request as any, route.authPurpose ?? "access");
                if (reply.sent) return;
                if (
                  route.sudo ||
                  route.sudoMethods?.includes(request.method)
                ) {
                  await authenticateSudo(request as any);
                }
                if (reply.sent) return;
                await requireCsrf(request as any, reply);
              }
            : (request) =>
                authenticate(request as any, route.authPurpose ?? "access"),
    });
  }
};
