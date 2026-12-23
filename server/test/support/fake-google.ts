import { assertNoUnexpectedCalls, interceptHost, jsonResponse, releaseHost } from "./network";

/** Les hôtes Google appelés par le Manager Digital : jetons OAuth et identité du compte. */
const GOOGLE_HOSTS = ["oauth2.googleapis.com", "openidconnect.googleapis.com"];

interface Route {
  method: string;
  url: string; // hôte + chemin : "oauth2.googleapis.com/token"
  status: number;
  body: unknown;
}

export interface GoogleCall {
  method: string;
  url: string; // hôte + chemin
  headers: Headers;
  body?: string; // formulaire encodé : new URLSearchParams(call.body)
}

/**
 * Un faux Google, sur le modèle du faux Graph Meta : seules les routes déclarées avec `on()`
 * répondent. Tout autre appel est refusé et signalé par `assertNoUnexpectedCalls()`.
 */
export class FakeGoogle {
  readonly calls: GoogleCall[] = [];
  private routes: Route[] = [];

  install() {
    this.calls.length = 0;
    this.routes = [];
    for (const host of GOOGLE_HOSTS) {
      interceptHost(host, ({ method, url, headers, body }) => {
        const target = `${url.hostname}${url.pathname}`;
        const route = this.routes.find((r) => r.method === method && r.url === target);
        if (!route) return undefined;
        this.calls.push({ method, url: target, headers, body });
        return jsonResponse(route.body, route.status);
      });
    }
  }

  uninstall() {
    for (const host of GOOGLE_HOSTS) releaseHost(host);
  }

  /** Déclare une réponse. `url` : hôte + chemin, sans https. La première route qui correspond gagne. */
  on(method: string, url: string, body: unknown, status = 200) {
    this.routes.push({ method: method.toUpperCase(), url, status, body });
    return this;
  }

  /** Le compte Google qui donne son accord : échange du code, puis identité. */
  givenConsent(account: { sub: string; email: string; refreshToken?: string; scope?: string }) {
    this.on("POST", "oauth2.googleapis.com/token", {
      access_token: `access-${account.sub}`,
      expires_in: 3599,
      ...(account.refreshToken ? { refresh_token: account.refreshToken } : {}),
      scope: account.scope ?? "openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/business.manage",
      token_type: "Bearer",
    });
    this.on("GET", "openidconnect.googleapis.com/v1/userinfo", { sub: account.sub, email: account.email, name: account.email });
    return this;
  }

  assertNoUnexpectedCalls() {
    assertNoUnexpectedCalls();
  }
}
