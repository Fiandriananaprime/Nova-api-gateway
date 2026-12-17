import { describe, expect, it } from "vitest";
import { proxyRoutes } from "../src/proxy/routes.js";

describe("Gateway storefront route protection", () => {
  it("allows unauthenticated reads on storefront prefixes but protects every mutation with auth and CSRF", () => {
    for (const prefix of [
      "/categories",
      "/products",
      "/stores",
      "/stores/:id/products",
      "/stores/:id/reviews",
    ]) {
      const route = proxyRoutes.find((candidate) => candidate.prefix === prefix);
      expect(route, prefix).toMatchObject({
        public: true,
        publicMethods: ["GET", "HEAD"],
        csrf: true,
      });
    }
  });

  it("keeps both OAuth browser endpoints public", () => {
    const auth = proxyRoutes.find((route) => route.prefix === "/auth");
    const oauth = proxyRoutes.find((route) => route.prefix === "/auth/oauth");
    expect(oauth).toEqual({ prefix: "/auth/oauth", service: "auth", public: true });
    expect(proxyRoutes.indexOf(oauth!)).toBeLessThan(proxyRoutes.indexOf(auth!));
  });

  it("keeps optional authentication only for public store reads", () => {
    const stores = proxyRoutes.find((route) => route.prefix === "/stores");
    expect(stores).toMatchObject({
      public: true,
      publicMethods: ["GET", "HEAD"],
      optionalAuth: true,
      csrf: true,
    });
  });
});
