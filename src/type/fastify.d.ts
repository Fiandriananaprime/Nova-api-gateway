import "fastify";

declare module "fastify" {
  interface FastifyRequest {
    userId: string | null;
    userName: string | null;
    sessionId?: string;
    role: string
  }
}