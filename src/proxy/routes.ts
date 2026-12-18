export type ServiceName =
  | "auth"
  | "export"
  | "user"
  | "product"
  | "store"
  | "order"
  | "payment"
  | "delivery"
  | "admin"
  | "notification";

export interface ProxyRoute {
  prefix: string;
  service: ServiceName;
  rewritePrefix?: string;
  public?: boolean;
  publicMethods?: string[];
  optionalAuth?: boolean;
  csrf?: boolean;
  authPurpose?: "access" | "verification" | "sudo";
  sudo?: boolean;
  sudoMethods?: string[];
  unimplemented?: boolean;
}

export const proxyRoutes: ProxyRoute[] = [
  { prefix: "/account/data-export", service: "export", rewritePrefix: "/api/account/data-export", csrf: true },
  {
    prefix: "/auth/register/seller", service: "admin", rewritePrefix: "/internal/seller-applications",
  },
  { prefix: "/auth/password/reset", service: "auth", authPurpose: "verification" },
  { prefix: "/auth/csrf", service: "auth", authPurpose: "verification" },
  { prefix: "/auth/email/verify", service: "auth", authPurpose: "verification" },
  { prefix: "/auth/phone/verify", service: "auth", authPurpose: "verification" },
  { prefix: "/auth/:channel/resend-verification", service: "auth", authPurpose: "verification" },
  { prefix: "/auth/access/csrf", service: "auth", authPurpose: "access" },
  { prefix: "/auth/me", service: "auth", authPurpose: "access" },
  { prefix: "/auth/logout", service: "auth", authPurpose: "access" },
  { prefix: "/auth/sudo", service: "auth", authPurpose: "access" },
  { prefix: "/auth/oauth", service: "auth", public: true },
  { prefix: "/auth", service: "auth", public: true },

  { prefix: "/account/notifications", service: "notification", csrf: true },
  { prefix: "/account/2fa/setup", service: "auth", rewritePrefix: "/api/account/2fa", csrf: true, sudoMethods: ["POST"] },
  { prefix: "/account/2fa", service: "auth", csrf: true, sudoMethods: ["POST","DELETE"] },
  { prefix: "/account/privacy", service: "user", csrf: true },
  { prefix: "/account/consents", service: "user", csrf: true },
  {prefix: "/account/profile", service: "auth", csrf: true ,sudoMethods: ["PATCH"] },
  { prefix: "/account", service: "auth", csrf: true },
  
  { prefix: "/buyer/notifications/preferences", service: "user", csrf: true },
  { prefix: "/buyer/favorites/products", service: "user", csrf: true },
  { prefix: "/buyer/favorites/stores", service: "store", csrf: true },
  { prefix: "/buyer/payment-methods", service: "payment", csrf: true },
  { prefix: "/buyer/profile", service: "user", csrf: true },
  { prefix: "/buyer/addresses", service: "user", csrf: true },
  { prefix: "/buyer/preferences", service: "user", csrf: true },

  { prefix: "/seller/notifications/preferences", service: "user", csrf: true },
  { prefix: "/seller/verification", service: "admin", rewritePrefix: "/internal/seller-applications", csrf: true },
  { prefix: "/seller/followers", service: "store", csrf: true },
  { prefix: "/seller/settings/shipping", service: "store", csrf: true },
  { prefix: "/seller/stores", service: "store", csrf: true },
  { prefix: "/seller/shipping/settings", service: "store", csrf: true },
  { prefix: "/seller/shipping/track", service: "delivery", csrf: true },
  { prefix: "/seller/payout-methods", service: "payment", csrf: true },
  { prefix: "/seller/payout-settings", service: "payment", csrf: true },
  { prefix: "/seller/payouts", service: "payment", rewritePrefix: "/seller/payouts", csrf: true },
  { prefix: "/seller/deliveries", service: "delivery", csrf: true },
  { prefix: "/seller/business", service: "store", csrf: true },
  { prefix: "/seller/products", service: "product", csrf: true },
  { prefix: "/seller/inventory", service: "product", csrf: true },
  { prefix: "/seller/orders", service: "order", csrf: true },
  { prefix: "/seller/balance", service: "payment", csrf: true },
  { prefix: "/seller/reviews", service: "product", csrf: true },
  { prefix: "/seller/promotions", service: "product", csrf: true },
  { prefix: "/seller/customers", service: "user", csrf: true },
  { prefix: "/seller/profile", service: "user", csrf: true },
  { prefix: "/seller/settings", service: "user", csrf: true },

  { prefix: "/admin/orders/:id/tracking", service: "delivery", csrf: true },
  { prefix: "/admin/notifications/preferences", service: "user", csrf: true },
  { prefix: "/admin/sellers/applications", service: "admin", csrf: true },
  { prefix: "/admin/delivery/agents", service: "delivery", csrf: true },
  { prefix: "/admin/payments", service: "payment", csrf: true },
  { prefix: "/admin/products", service: "product", csrf: true },
  { prefix: "/admin/categories", service: "store", csrf: true },
  { prefix: "/admin/promotions", service: "product", csrf: true },
  { prefix: "/admin/reviews", service: "product", csrf: true },
  { prefix: "/admin/audit-logs", service: "admin", csrf: true },
  { prefix: "/admin/platform-settings", service: "admin", csrf: true },
  { prefix: "/admin/events", service: "admin", csrf: true },
  { prefix: "/admin/dashboard", service: "admin" },
  { prefix: "/admin/top-sellers", service: "admin" },
  { prefix: "/admin/reports", service: "admin", csrf: true },
  { prefix: "/admin/stores/:id/orders", service: "order", csrf: true },
  { prefix: "/admin/stores", service: "store", csrf: true },
  { prefix: "/admin/users", service: "user", csrf: true },
  { prefix: "/admin/admins", service: "admin", csrf: true },
  { prefix: "/admin/orders", service: "order", csrf: true },
  { prefix: "/admin/profile", service: "auth", rewritePrefix: "/api/account/profile", csrf: true, sudoMethods: ["PATCH"] },
  { prefix: "/admin/settings", service: "user", csrf: true },
  { prefix: "/admin/security", service: "auth", rewritePrefix: "/api/account/security", csrf: true },

  { prefix: "/moderator/inventory", service: "product", csrf: true },
  { prefix: "/moderator/products", service: "product", csrf: true },

  { prefix: "/orders/:id/tracking", service: "delivery", csrf: true },
  { prefix: "/orders", service: "order", csrf: true },

  { prefix: "/checkout", service: "order", csrf: true },
  { prefix: "/cart", service: "order", csrf: true },

  { prefix: "/delivery", service: "delivery", csrf: true },

  { prefix: "/categories", service: "store", public: true, publicMethods: ["GET", "HEAD"], csrf: true },
  { prefix: "/products", service: "product", public: true, publicMethods: ["GET", "HEAD"], csrf: true },
  { prefix: "/stores/:id/products", service:"product", public: true, publicMethods: ["GET", "HEAD"], csrf: true },
  { prefix: "/stores/:id/reviews", service: "product", public: true, publicMethods: ["GET", "HEAD"], csrf: true },
  { prefix: "/stores", service: "store", public: true, publicMethods: ["GET", "HEAD"], optionalAuth: true, csrf: true },

  // Explicitly deferred features: authenticated callers receive 501 NOT_IMPLEMENTED.
  { prefix: "/api/novamarket-ai", service: "product", csrf: true, unimplemented: true },
  { prefix: "/seller/dashboard", service: "store", csrf: true, unimplemented: true },
  { prefix: "/seller/analytics", service: "store", csrf: true, unimplemented: true },
  { prefix: "/seller/subscription", service: "payment", csrf: true, unimplemented: true },
  { prefix: "/seller/ai", service: "payment", csrf: true, unimplemented: true },
  { prefix: "/seller/automations", service: "payment", csrf: true, unimplemented: true },
  { prefix: "/seller/team", service: "payment", csrf: true, unimplemented: true },
  { prefix: "/seller/api-keys", service: "payment", csrf: true, unimplemented: true },
  { prefix: "/seller/webhooks", service: "payment", csrf: true, unimplemented: true },
  { prefix: "/seller/integrations", service: "payment", csrf: true, unimplemented: true },
];