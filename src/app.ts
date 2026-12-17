import Fastify from "fastify";

import { 
  registerHealth, 
  registerVersion,registerMetrics 
} from "@Fiandriananaprime/service-core";

import {
  registerCors,
  registerCookie,
  registerHelmet,
  registerObservability,
} from "./plugins/index.js";

import { registerProxies } from "./proxy/index.js";

import {
  registerWebSocket,
  websocketRoutes,
} from "./websocket/index.js";
import { registerErrorHandler } from "./errors/error-handler.js";
import { registerRedis } from "./database/redis.js";

const buildApp = () => {
  const app = Fastify({
    logger: true,
  });

  registerCors(app);
  registerCookie(app);
  registerHelmet(app);
  registerObservability(app);
  registerErrorHandler(app);
  registerRedis(app);

  registerWebSocket(app);
  websocketRoutes(app);

  app.register(registerProxies);

  registerHealth(app);

registerVersion(app, {
  service: "gateway portal",
  version: process.env["SERVICE_VERSION"] ?? "unknown",
  commit: process.env["GIT_COMMIT"] ?? "unknown"
});

registerMetrics(app);

  return app;
};

export default buildApp;