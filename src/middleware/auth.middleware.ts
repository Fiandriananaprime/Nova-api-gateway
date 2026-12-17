import { FastifyRequest } from "fastify";
import { AuthClient } from "../clients/auth.client.js";
import { getAccessTokenSession, type AuthPurpose } from "../database/redis.js";

const authClient = new AuthClient();

const getCookieValue = (request: FastifyRequest, name: string) => {
  const parsedValue = request.cookies?.[name];
  if (parsedValue) return parsedValue;

  const rawCookie = request.headers.cookie;
  if (!rawCookie) return undefined;

  const cookie = rawCookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));

  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : undefined;
};

const cookieByPurpose: Record<AuthPurpose, string> = {
  access: "access_token",
  verification: "verification_token",
  sudo: "sudo_mode",
};

export const getAuthToken = (request: FastifyRequest, purpose: AuthPurpose) => {
  const cookieToken = getCookieValue(request, cookieByPurpose[purpose]);
  if (cookieToken) return cookieToken;

  return undefined;
};

export const getAccessToken = (request: FastifyRequest) =>
  getAuthToken(request, "access");

const unauthorized = (message = "Unauthorized") => {
  const error = new Error(message) as Error & { statusCode: number; code: string };
  error.statusCode = 401;
  error.code = "UNAUTHORIZED";
  return error;
};

const missingSessionMessage: Record<AuthPurpose, string> = {
  access: "Access session required. Obtain its CSRF token from GET /auth/access/csrf.",
  verification: "Verification session required. Obtain its CSRF token from GET /auth/csrf.",
  sudo: "Sudo-mode session required for this action.",
};

export type UserRole = "buyer" | "seller" | "super_admin" | "admin"| "moderator"| "delivery"

export const authenticate = async (
  request: FastifyRequest,
  purpose: AuthPurpose = "access",
) => {
    const token = getAuthToken(request, purpose);
    if (!token) throw unauthorized(missingSessionMessage[purpose]);

    const session: { userId: string; sessionId: string; role: UserRole; userName?: string } =
      (await getAccessTokenSession(token, purpose)) ??
      await authClient.validateSession(token, purpose);

    request.userId = session.userId;
    request.role = session.role;
    request.sessionId = session.sessionId;
    request.userName = session.userName ?? null;
}

export const authenticateSudo = async (request: FastifyRequest) => {
  const accessUserId = request.userId;
  const accessSessionId = request.sessionId;
  await authenticate(request, "sudo");
  if (
    !accessUserId ||
    !accessSessionId ||
    request.userId !== accessUserId ||
    request.sessionId !== accessSessionId
  ) {
    throw unauthorized("Sudo token does not match access session");
  }
};

export const authenticateOptional = async (
  request: FastifyRequest,
  purpose: AuthPurpose = "access",
) => {
  const token = getAuthToken(request, purpose);

  if (!token) {
    request.userId = null;
    return;
  }
  const session: { userId: string; sessionId: string } =
    (await getAccessTokenSession(token, purpose)) ??
    await authClient.validateSession(token, purpose);

  request.userId = session.userId;
  request.sessionId = session.sessionId;
};
