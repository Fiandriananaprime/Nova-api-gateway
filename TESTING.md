# TESTING — NovaApiGateway

## Stack and scope
- TypeScript / Fastify 5 API gateway, Vitest 5.
- Tests cover HTTP app assembly, health/observability probes, JWT and internal-service authentication, CSRF protection, error mapping, audit logging, proxy header rewriting, and the canonical proxy route matrix.
- Verified on 2026-12-16: `npx vitest run` -> **9 files, 39 tests passed**; `npm run build` (`tsc`) passes.

## Commands
```bash
npm ci
npx vitest run            # full suite
npm run test:run          # script equivalent
npm run typecheck         # added script: tsc --noEmit
npm run build             # tsc
```

## Test inventory
| File | Coverage |
| --- | --- |
| `tests/app.test.ts` | Fastify app creation, route registration, proxy/auth wiring, health/version smoke checks via `inject`. |
| `tests/observability.test.ts` | `/health`, `/version`, metrics/readiness contract and error paths with mocked service-core metrics. |
| `tests/auth-middleware.test.ts` | Missing/malformed/valid bearer tokens, forwarded identity headers, gateway internal token handling. |
| `tests/csrf-middleware.test.ts` | Safe methods bypass, origin/header validation, rejected unsafe requests. |
| `tests/auth-client.test.ts` | Internal auth client request/response and token propagation with mocked `fetch`. |
| `tests/error-handler.test.ts` | Validation, `AppError`, upstream/unknown errors mapped to JSON responses. |
| `tests/audit.test.ts` | Audit trigger scope: only `/admin/*` and `/moderator/*` are audited; audit payload shape and sink failure handling. |
| `tests/proxy-routes.test.ts` | Canonical proxy registrations from `src/proxy/routes.ts`: prefixes, methods, auth/CSRF flags, rewrites. |
| `tests/proxy-headers.test.ts` | Proxy request header rewrite/strip behavior. |

## Endpoint map (gateway behavior)
The canonical route table is `src/proxy/routes.ts`; `tests/proxy-routes.test.ts` asserts every registered entry and its auth/CSRF configuration. Representative paths exercised through the app/tests include `/health`, `/version`, `/admin/*`, `/products/*`, and generic proxy paths.
- Gateway does not own business endpoints; it forwards to auth, user, product, store, order, payment, delivery, notification, and admin services.
- `/admin/*` routes and moderator routes are the only paths passed to the audit hook (`src/proxy/audit.ts`).

## Environment and test configuration
- `vitest.config.ts` includes `tests/**/*.test.ts`; compiled `tests/**/*.test.js` duplicates and `dist` are excluded.
- No production secrets are required. Do not set `INTERNAL_SERVICE_TOKEN` globally in Vitest config: `rewriteProxyRequestHeaders(..., undefined)` defaults to the env token and would mask missing-header tests.
- Redis and metrics registration are mocked per test because the gateway's real modules open connections or register duplicate Prometheus metrics.

## Mocks and isolation
- Redis module mocked; `registerMetrics` mocked per app instance to avoid duplicate metric errors.
- Auth client calls mocked with `fetch` stubs; no live downstream services or network ports.
- Every Fastify instance is closed after requests.

## Source fixes made for this work
- `src/proxy/register.ts` and `src/websocket/routes.ts`: type casts only, to make `tsc` build on `dev` pass. No runtime business logic was changed.
- `package.json`: added `typecheck` script.

## Known gaps and limitations
- No live Redis, RabbitMQ, WebSocket handshake, or downstream service integration is exercised; proxy tests assert route configuration and header transformation, not real network forwarding.
- Security/config behavior depends on env values supplied at deployment time; tests document the defaults and failure modes but do not validate real secrets.
- UI and browser behavior are not part of this repository's test scope.

## Coverage method
- Line/branch coverage is not enforced in CI yet. Coverage can be collected with `npx vitest run --coverage` after installing `@vitest/coverage-v8`; this repository does not currently include that dependency.
