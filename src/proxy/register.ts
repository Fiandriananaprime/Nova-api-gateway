import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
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

    const authPurpose = route.authPurpose ?? "access";
    const requiresSudo = (method: string) =>
      route.sudo === true || route.sudoMethods?.includes(method) === true;

    let preHandler:
      | ((request: FastifyRequest, reply: FastifyReply) => Promise<void>)
      | undefined;

    if (route.optionalAuth) {
      if (route.publicMethods) {
        preHandler = async (request, reply) => {
          if (route.publicMethods?.includes(request.method)) {
            await authenticateOptional(request as any, authPurpose);
            return;
          }
          await authenticate(request as any, authPurpose);
          if (reply.sent) return;
          if (requiresSudo(request.method)) await authenticateSudo(request as any);
          if (reply.sent) return;
          if (route.csrf) await requireCsrf(request as any, reply);
        };
      } else {
        preHandler = (request) => authenticateOptional(request as any, authPurpose);
      }
    } else if (route.public) {
      if (route.publicMethods) {
        preHandler = async (request, reply) => {
          if (route.publicMethods?.includes(request.method)) return;
          await authenticate(request as any, authPurpose);
          if (reply.sent) return;
          if (requiresSudo(request.method)) await authenticateSudo(request as any);
          if (reply.sent) return;
          if (route.csrf) await requireCsrf(request as any, reply);
        };
      }
    } else if (route.csrf) {
      preHandler = async (request, reply) => {
        await authenticate(request as any, authPurpose);
        if (reply.sent) return;
        if (requiresSudo(request.method)) await authenticateSudo(request as any);
        if (reply.sent) return;
        await requireCsrf(request as any, reply);
      };
    } else {
      preHandler = (request) => authenticate(request as any, authPurpose);
    }

    await app.register(proxy, {
      upstream,
      prefix: route.prefix,
      rewritePrefix: route.rewritePrefix ?? `${API_PREFIX}${route.prefix}`,
      replyOptions: {
        rewriteRequestHeaders: (request, headers) =>
          rewriteProxyRequestHeaders(route.service, request as any, headers),
      },
      preHandler,
    });
  }
};
