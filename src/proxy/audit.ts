import type { FastifyReply, FastifyRequest } from "fastify";
import { services } from "../config/index.js";

const AUDITED_ROLES = new Set(["admin", "super_admin", "moderator"]);
const AUDITED_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function auditAdministrativeMutation(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const path = new URL(request.url, "http://gateway").pathname;
  const method = request.method.toUpperCase();
  if (
    !AUDITED_METHODS.has(method)
    || !/^\/(?:admin|moderator)\//.test(path)
    || !request.userId
    || !AUDITED_ROLES.has(request.role)
  ) {
    return;
  }

  const adminServiceUrl = services.admin;
  const internalToken = process.env["INTERNAL_SERVICE_TOKEN"];
  if (!adminServiceUrl || !internalToken) {
    request.log.error({ path }, "Administrative audit logging is not configured");
    return;
  }

  const segments = path.split("/").filter(Boolean);
  const resourceId = segments.find((segment) => UUID_PATTERN.test(segment));
  const pathForLog = path.slice(0, 512);
  const action = `${method} ${pathForLog}`.slice(0, 200);
  const payload = {
    adminId: request.userId,
    adminName: request.userName?.trim() || request.userId,
    action,
    resource: segments.slice(0, 2).join("/").slice(0, 100),
    ...(resourceId ? { resourceId } : {}),
    ipAddress: request.ip.slice(0, 64),
    metadata: {
      actorRole: request.role,
      method,
      path: pathForLog,
      statusCode: reply.statusCode,
    },
  };

  try {
    const response = await fetch(
      `${adminServiceUrl.replace(/\/$/, "")}/internal/audit-logs`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-internal-service-token": internalToken,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(2000),
      },
    );
    if (!response.ok) {
      request.log.error(
        { path, statusCode: response.status },
        "Admin service rejected an audit log event",
      );
    }
  } catch (error) {
    request.log.error({ err: error, path }, "Failed to persist an administrative audit log");
  }
}
