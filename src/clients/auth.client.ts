
import { services } from "../config"
import { http } from "./axios"
import type { AuthPurpose } from "../database/redis.js";

const BASE_URL = services.auth

function internalServiceHeaders() {
  const token = process.env["INTERNAL_SERVICE_TOKEN"];
  if (!token) throw new Error("INTERNAL_SERVICE_TOKEN is required for gateway-to-auth calls");
  return { "x-internal-service-token": token };
}

export class AuthClient {
    private readonly baseUrl = BASE_URL

    async validateSession(token: string, purpose: AuthPurpose = "access") {
      const session = await http.post(`${this.baseUrl}/internal/validate`, {
        access_token: token,
        purpose,
      }, { headers: internalServiceHeaders() })
      return session.data
    }

    async validateCsrf(accessToken: string, csrfToken: string): Promise<boolean> {
      const response = await http.post(`${this.baseUrl}/internal/validate-csrf`, {
        access_token: accessToken,
        csrf_token: csrfToken,
      }, { headers: internalServiceHeaders() });

      return response.data.valid === true;
    }
}