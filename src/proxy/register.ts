import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import proxy from "@fastify/http-proxy";
import { services } from "../config/index.js";
import { proxyRoutes, type ProxyRoute } from "./routes.js";
import {
  authenticate,
  authenticateOptional,
  authenticateSudo,
} from "../middleware/auth.middleware.js";
import { requireCsrf } from "../middleware/csrf.middleware.js";
import { auditAdministrativeMutation } from "./audit.js";
import { rewriteProxyRequestHeaders } from "./headers.js";

const API_PREFIX = "/api";

type RoutePreHandler = (request: FastifyRequest, reply: FastifyReply) => Promise<void>;

const buildPreHandler = (route: ProxyRoute): RoutePreHandler | undefined => {
  const authPurpose = route.authPurpose ?? "access";
  const requiresSudo = (method: string) =>
    route.sudo === true || route.sudoMethods?.includes(method) === true;

  if (route.optionalAuth) {
    if (route.publicMethods) {
      return async (request, reply) => {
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
    }
    return (request) => authenticateOptional(request as any, authPurpose);
  }

  if (route.public) {
    if (route.publicMethods) {
      return async (request, reply) => {
        if (route.publicMethods?.includes(request.method)) return;
        await authenticate(request as any, authPurpose);
        if (reply.sent) return;
        if (requiresSudo(request.method)) await authenticateSudo(request as any);
        if (reply.sent) return;
        if (route.csrf) await requireCsrf(request as any, reply);
      };
    }
    return undefined;
  }

  if (route.csrf) {
    return async (request, reply) => {
      await authenticate(request as any, authPurpose);
      if (reply.sent) return;
      if (requiresSudo(request.method)) await authenticateSudo(request as any);
      if (reply.sent) return;
      await requireCsrf(request as any, reply);
    };
  }

  return (request) => authenticate(request as any, authPurpose);
};

export const registerProxies = async (app: FastifyInstance) => {
  app.addHook("onResponse", auditAdministrativeMutation);

  for (const route of proxyRoutes) {
    const preHandler = buildPreHandler(route);

    if (route.unimplemented) {
      const handler = async (_request: FastifyRequest, reply: FastifyReply) =>
        reply.code(501).send({
          error: {
            code: "NOT_IMPLEMENTED",
            message: "This feature is not implemented yet.",
          },
        });
      const options = preHandler ? { preHandler } : {};

      app.all(route.prefix, options, handler);
      app.all(`${route.prefix}/*`, options, handler);
      continue;
    }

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
      preHandler,
    });
  }
};
