import type { FastifyRequest } from "fastify";
import type { IncomingHttpHeaders } from "node:http";
import type { IncomingHttpHeaders as Http2IncomingHttpHeaders } from "node:http2";

import type { ServiceName } from "./routes.js";

export function rewriteProxyRequestHeaders(
  service: ServiceName,
  request: FastifyRequest,
  headers: IncomingHttpHeaders | Http2IncomingHttpHeaders,
  internalToken = process.env["INTERNAL_SERVICE_TOKEN"],
): IncomingHttpHeaders | Http2IncomingHttpHeaders {
  const forwardedHeaders: IncomingHttpHeaders | Http2IncomingHttpHeaders = { ...headers };

  // Client-supplied identity and service credentials are never trusted.
  delete forwardedHeaders["x-user-id"];
  delete forwardedHeaders["x-user-role"];
  delete forwardedHeaders["x-user-name"];
  delete forwardedHeaders["x-internal-service-token"];

  if (request.userId) forwardedHeaders["x-user-id"] = request.userId;
  if (request.role) forwardedHeaders["x-user-role"] = request.role;
  if (request.userName) forwardedHeaders["x-user-name"] = request.userName;

  const storeId = request.headers["x-store-id"];
  delete forwardedHeaders["x-store-id"];
  if (typeof storeId === "string") forwardedHeaders["x-store-id"] = storeId;

  if (!internalToken || internalToken.length < 32) {
    const error = new Error("A high-entropy INTERNAL_SERVICE_TOKEN is required for Gateway-to-service requests") as Error & { statusCode: number };
    error.statusCode = 503;
    throw error;
  }
  forwardedHeaders["x-internal-service-token"] = internalToken;

  return forwardedHeaders;
}
