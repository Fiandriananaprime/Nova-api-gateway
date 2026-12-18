# NovaMarket API Gateway

![Node.js 22](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![Fastify 5](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white) ![Redis](https://img.shields.io/badge/Redis-DC382D?logo=redis&logoColor=white) ![WebSocket](https://img.shields.io/badge/WebSocket-010101?logo=socketdotio&logoColor=white)

Single HTTP entry point for the NovaMarket buyer, seller, and admin applications. Built with Node.js 22+, TypeScript, and Fastify 5.

## Responsibilities

- Reverse-proxy requests to the nine domain services; business rules remain in those services.
- Cookie-based authentication, optional/public route handling, CSRF checks, and sudo-protected mutations.
- Strip client-supplied identity/service-auth headers and forward trusted gateway identity.
- CORS, security headers, rate limiting, WebSocket transport, request logging, and health/metrics endpoints.
- Administrative mutation audit hooks.

## Service routing

| Domain | Upstream |
|---|---|
| Auth | `AUTH_SERVICE_URL` |
| Users/accounts | `USER_SERVICE_URL` |
| Products/catalog | `PRODUCT_SERVICE_URL` |
| Stores | `STORE_SERVICE_URL` |
| Orders/cart/checkout | `ORDER_SERVICE_URL` |
| Payments | `PAYMENT_SERVICE_URL` |
| Delivery | `DELIVERY_SERVICE_URL` |
| Administration | `ADMIN_SERVICE_URL` |
| Notifications | `NOTIFICATION_SERVICE_URL` |

Routes and prefixes are defined in `src/proxy/routes.ts`. Unconfigured upstreams are not registered.

## Requirements

- Node.js 22+
- npm
- Redis (when enabled by the configured plugins)
- Reachability to the backend upstreams

## Local setup

```bash
npm ci
cp .env.example .env
npm run dev
```

Build and run:

```bash
npm run build
npm start
```

Tests:

```bash
npm run test:run
```

Default port: `3000`.

## Configuration

Set the service URLs listed above, `PORT`, `NODE_ENV`, frontend origins, cookie settings, Redis settings, and a high-entropy `INTERNAL_SERVICE_TOKEN` shared with the internal services. Never commit real credentials. In container networks, use service DNS names rather than `localhost`.

## Security contract

- Browser authentication uses HttpOnly cookies; state-changing cookie-authenticated requests require CSRF validation.
- The gateway must be the only public ingress to HTTP domain services.
- Backend services must validate the shared internal-service token and must not trust caller-supplied identity headers.
- Keep the shared token identical across the gateway and each protected upstream; rotate it as a coordinated secret change.

## Project layout

- `src/proxy/`: route map, proxy registration, trusted header rewriting, audit hooks.
- `src/middleware/`: authentication and CSRF enforcement.
- `src/config/`: environment-based service configuration.
- `src/websocket/`: WebSocket transport.
- `openapi.yaml`: API contract.

## Health and API docs

The service exposes health endpoints (including `/health` and `/health/services`). See `openapi.yaml` and the Fastify Swagger configuration for the available API documentation.

## CI

GitHub Actions installs dependencies, builds TypeScript, and runs Vitest. The workflow needs read access to the private NovaMarket npm packages.

## Shared contracts

- `@Fiandriananaprime/nova_api_type` is pinned to exact version `2.0.1`.
- Unimplemented feature prefixes return `501` with `{ error: { code: "NOT_IMPLEMENTED", message } }`.
- Verify with `npm test -- --run` and `npx tsc --noEmit`.
