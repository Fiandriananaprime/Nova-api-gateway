import { describe, expect, it } from "vitest";
import { proxyRoutes, type ServiceName } from "../src/proxy/routes.js";

const configuredServices: ServiceName[] = [
  "auth",
  "export",
  "user",
  "product",
  "store",
  "order",
  "payment",
  "delivery",
  "admin",
  "notification",
];

describe("Gateway proxy route table", () => {
  it("declares a service for every route and only uses known services", () => {
    expect(proxyRoutes.length).toBeGreaterThan(50);
    for (const route of proxyRoutes) {
      expect(configuredServices).toContain(route.service);
      expect(route.prefix.startsWith("/")).toBe(true);
    }
  });

  it("has no duplicate route prefixes", () => {
    const prefixes = proxyRoutes.map((route) => route.prefix);
    expect(new Set(prefixes).size).toBe(prefixes.length);
  });

  it("keeps authentication on every route except explicitly public prefixes", () => {
    const expectedPublic = new Set([
      "/auth",
      "/auth/oauth",
      "/categories",
      "/products",
      "/stores/:id/products",
      "/stores/:id/reviews",
      "/stores",
    ]);

    const unexpected = proxyRoutes
      .filter((route) => route.public && !expectedPublic.has(route.prefix))
      .map((route) => route.prefix);
    expect(unexpected).toEqual([]);

    const publiclyReadable = proxyRoutes
      .filter((route) => route.public && !route.prefix.startsWith("/auth"))
      .map((route) => route.prefix)
      .sort();
    expect(publiclyReadable).toEqual([
      "/categories",
      "/products",
      "/stores",
      "/stores/:id/products",
      "/stores/:id/reviews",
    ]);
  });

  it("forwards gateway identity for seller application and seller verification to admin", () => {
    expect(proxyRoutes).toContainEqual(
      expect.objectContaining({
        prefix: "/auth/register/seller",
        service: "admin",
        rewritePrefix: "/internal/seller-applications",
      }),
    );
    expect(proxyRoutes).toContainEqual(
      expect.objectContaining({
        prefix: "/seller/verification",
        service: "admin",
        rewritePrefix: "/internal/seller-applications",
        csrf: true,
      }),
    );
  });

  it("maps account security and admin profile aliases to the auth account endpoints", () => {
    expect(proxyRoutes).toContainEqual(
      expect.objectContaining({
        prefix: "/account/2fa/setup",
        service: "auth",
        rewritePrefix: "/api/account/2fa",
        csrf: true,
        sudoMethods: ["POST"],
      }),
    );
    expect(proxyRoutes).toContainEqual(
      expect.objectContaining({
        prefix: "/admin/profile",
        service: "auth",
        rewritePrefix: "/api/account/profile",
        sudoMethods: ["PATCH"],
      }),
    );
    expect(proxyRoutes).toContainEqual(
      expect.objectContaining({
        prefix: "/admin/security",
        service: "auth",
        rewritePrefix: "/api/account/security",
      }),
    );
  });

  it("keeps public product reads unauthenticated while protecting product mutations with CSRF", () => {
    const products = proxyRoutes.find((route) => route.prefix === "/products");
    expect(products).toMatchObject({
      public: true,
      publicMethods: ["GET", "HEAD"],
      csrf: true,
    });
  });

  it("requires the verification session purpose for verification routes", () => {
    for (const prefix of [
      "/auth/csrf",
      "/auth/email/verify",
      "/auth/phone/verify",
      "/auth/password/reset",
    ]) {
      expect(proxyRoutes.find((route) => route.prefix === prefix)).toMatchObject({
        service: "auth",
        authPurpose: "verification",
      });
    }
  });

  it("routes order, payment, and delivery endpoints to their owning services", () => {
    const ownership: Record<string, ServiceName> = {
      "/cart": "order",
      "/checkout": "order",
      "/orders": "order",
      "/buyer/payment-methods": "payment",
      "/seller/payouts": "payment",
      "/admin/payments": "payment",
      "/delivery": "delivery",
      "/admin/orders/:id/tracking": "delivery",
      "/seller/deliveries": "delivery",
    };
    for (const [prefix, service] of Object.entries(ownership)) {
      expect(proxyRoutes.find((route) => route.prefix === prefix)?.service).toBe(service);
    }
  });
});
