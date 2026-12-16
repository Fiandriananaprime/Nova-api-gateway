
import { services } from "../config"
import { http } from "./axios"
import type { AuthPurpose } from "../database/redis.js";

const BASE_URL = services.auth

export class AuthClient {
    private readonly baseUrl = BASE_URL

    async validateSession(token: string, purpose: AuthPurpose = "access") {
      const session = await http.post(`${this.baseUrl}/internal/validate`, {
        access_token: token,
        purpose,
      })
      return session.data
    }

    async validateCsrf(accessToken: string, csrfToken: string): Promise<boolean> {
      const response = await http.post(`${this.baseUrl}/internal/validate-csrf`, {
        access_token: accessToken,
        csrf_token: csrfToken,
      });

      return response.data.valid === true;
    }
}