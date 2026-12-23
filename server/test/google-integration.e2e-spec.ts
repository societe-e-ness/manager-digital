import type { INestApplication } from "@nestjs/common";
import type TestAgent from "supertest/lib/agent";
import { DatabaseService } from "../src/core/database/database.service";
import { IntegrationsService } from "../src/core/integrations/integrations.service";
import { TokenRefreshJob } from "../src/core/integrations/token-refresh.job";
import { createTestApp, resetDatabase } from "./support/app";
import { loginAs } from "./support/auth";
import { FakeGoogle } from "./support/fake-google";
import { FakeGraph } from "./support/fake-graph";
import { givenOverride, givenSite } from "./support/rights";

const FRONT = "http://localhost:5173";
const REVIEWS = ["reviews.read", "reviews.reply", "reviews.manage"];

/**
 * Connexion d'un compte Google (ticket 02 de la spec Avis Google) : OAuth sur des routes
 * propres à Google, droit reviews.manage, jetons chiffrés, retour vers la page Avis du front.
 */
describe("Connexion d'un compte Google (HTTP)", () => {
  let app: INestApplication;
  let db: DatabaseService;
  const google = new FakeGoogle();
  const graph = new FakeGraph();
  let clientA: number;
  let ids: { marie: number; paul: number };
  let marie: TestAgent; // Utilisateur client du Client A, avec reviews.manage
  let paul: TestAgent; // Utilisateur client du Client A, avec social.manage seulement

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DatabaseService);
  });

  beforeEach(async () => {
    await resetDatabase(db);
    google.install();
    graph.install();
    clientA = (await db.client.create({ data: { name: "Boulangerie Martin" } })).id;
    const site = await givenSite(db, clientA, "martin.fr", [...REVIEWS, "social.manage"]);
    const client = { clients: { create: { client_id: clientA } } };
    ids = {
      marie: (await db.user.create({ data: { email: "marie@martin.fr", type: "CLIENT", ...client } })).id,
      paul: (await db.user.create({ data: { email: "paul@martin.fr", type: "CLIENT", ...client } })).id,
    };
    await givenOverride(db, ids.marie, "reviews.manage", "ADD", site.id);
    await givenOverride(db, ids.paul, "social.manage", "ADD", site.id);
    marie = await loginAs(app, "marie@martin.fr");
    paul = await loginAs(app, "paul@martin.fr");
  });

  afterEach(() => {
    google.assertNoUnexpectedCalls();
    google.uninstall();
    graph.uninstall();
  });

  afterAll(async () => {
    await app.close();
  });

  /** Départ vers Google pour ce Client : le state signé que Google renverra. */
  async function startConnection(agent: TestAgent, clientId: number) {
    const started = await agent.get(`/integrations/google/oauth/connect?clientId=${clientId}`).expect(302);
    return new URL(started.headers.location).searchParams.get("state")!;
  }

  /** Connexion complète, jusqu'au retour vers le front. */
  async function connectGoogle(agent: TestAgent, clientId: number) {
    const state = await startConnection(agent, clientId);
    return agent.get(`/integrations/google/oauth/callback?code=abc&state=${state}`).expect(302);
  }

  function expectBack(location: string, expected: { connexion?: string; erreur?: string }) {
    const back = new URL(location);
    expect(back.origin + back.pathname).toBe(`${FRONT}/avis`);
    expect(back.searchParams.get("clientId")).toBe(String(clientA));
    expect(back.searchParams.get("connexion")).toBe(expected.connexion ?? null);
    expect(back.searchParams.get("erreur")).toBe(expected.erreur ?? null);
    expect(location).not.toContain("token");
  }

  describe("départ vers Google", () => {
    it("envoie vers l'écran de consentement Google, avec le scope business.manage et un jeton de renouvellement", async () => {
      const res = await marie.get(`/integrations/google/oauth/connect?clientId=${clientA}`).expect(302);

      const url = new URL(res.headers.location);
      expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
      expect(url.searchParams.get("client_id")).toBe("test-google-client-id");
      expect(url.searchParams.get("redirect_uri")).toBe("http://localhost:3000/integrations/google/oauth/callback");
      expect(url.searchParams.get("response_type")).toBe("code");
      expect(url.searchParams.get("scope")!.split(" ")).toContain("https://www.googleapis.com/auth/business.manage");
      expect(url.searchParams.get("access_type")).toBe("offline");
      expect(url.searchParams.get("prompt")).toBe("consent");
      expect(url.searchParams.get("state")).toBeTruthy();
    });

    it("refuse un utilisateur sans reviews.manage, même avec social.manage", async () => {
      const res = await paul.get(`/integrations/google/oauth/connect?clientId=${clientA}`).expect(403);
      expect(res.body.type).toBe("missing-feature");
    });

    it("réserve l'accès Google de l'agence aux Utilisateurs agence", async () => {
      const res = await marie.get("/integrations/google/oauth/connect").expect(403);
      expect(res.body.type).toBe("agency-only");
    });
  });

  describe("retour de Google", () => {
    it("crée une Intégration Google, jetons chiffrés, et ramène vers la page Avis", async () => {
      google.givenConsent({ sub: "google-marie", email: "marie@gmail.com", refreshToken: "refresh-marie" });

      const res = await connectGoogle(marie, clientA);

      expectBack(res.headers.location, { connexion: "ok" });
      const integration = await db.integration.findFirstOrThrow();
      expect(integration).toMatchObject({
        provider: "GOOGLE",
        external_user_id: "google-marie",
        client_id: clientA,
        created_by_id: ids.marie,
        status: "ACTIVE",
      });
      expect(integration.scopes).toContain("https://www.googleapis.com/auth/business.manage");
      // jetons chiffrés en base, jamais en clair
      const integrations = app.get(IntegrationsService);
      expect(integration.access_token).not.toContain("access-google-marie");
      expect(integrations.decrypt(integration.access_token)).toBe("access-google-marie");
      expect(integration.refresh_token).not.toContain("refresh-marie");
      expect(integrations.decrypt(integration.refresh_token!)).toBe("refresh-marie");
      // le jeton d'accès Google dure une heure
      const minutes = (integration.expires_at!.getTime() - Date.now()) / 60_000;
      expect(minutes).toBeGreaterThan(55);
      expect(minutes).toBeLessThanOrEqual(60);
      // le code est échangé avec l'identité de notre application
      const exchange = new URLSearchParams(google.calls.find((c) => c.url === "oauth2.googleapis.com/token")!.body);
      expect(exchange.get("grant_type")).toBe("authorization_code");
      expect(exchange.get("code")).toBe("abc");
      expect(exchange.get("client_id")).toBe("test-google-client-id");
      expect(exchange.get("client_secret")).toBe("test-google-client-secret");
    });

    it("une reconnexion de la même personne pour le même Client met à jour l'Intégration, et garde le jeton de renouvellement si Google n'en redonne pas", async () => {
      google.givenConsent({ sub: "google-marie", email: "marie@gmail.com", refreshToken: "refresh-marie" });
      await connectGoogle(marie, clientA);
      const first = await db.integration.findFirstOrThrow();

      google.install(); // nouvelles réponses : Google ne renvoie pas de jeton de renouvellement cette fois
      google.givenConsent({ sub: "google-marie", email: "marie@gmail.com" });
      await connectGoogle(marie, clientA);

      const [again] = await db.integration.findMany();
      expect(again.id).toBe(first.id);
      expect(app.get(IntegrationsService).decrypt(again.refresh_token!)).toBe("refresh-marie");
      expect(await db.integration.count()).toBe(1);
    });

    it("un consentement refusé ramène vers la page Avis avec l'erreur, sans appeler Google", async () => {
      const state = await startConnection(marie, clientA);

      const res = await marie.get(`/integrations/google/oauth/callback?error=access_denied&state=${state}`).expect(302);

      expectBack(res.headers.location, { erreur: "google-consent-refused" });
      expect(google.calls).toHaveLength(0);
      expect(await db.integration.count()).toBe(0);
    });

    it("refuse un retour dont le state a été lancé par quelqu'un d'autre, sans appeler Google", async () => {
      const { id: pirateId } = await db.user.create({ data: { email: "pirate@test.fr", type: "AGENCY" } });
      await givenOverride(db, pirateId, "reviews.manage", "ADD");
      const pirate = await loginAs(app, "pirate@test.fr");
      const state = await startConnection(pirate, clientA);

      const res = await marie.get(`/integrations/google/oauth/callback?code=abc&state=${state}`).expect(302);

      expect(new URL(res.headers.location).searchParams.get("erreur")).toBe("oauth-state-mismatch");
      expect(google.calls).toHaveLength(0);
      expect(await db.integration.count()).toBe(0);
    });

    it("refuse un state de connexion Meta présenté au retour de Google", async () => {
      await givenOverride(db, ids.marie, "social.manage", "ADD");
      const started = await marie.get(`/integrations/oauth/connect?clientId=${clientA}`).expect(302);
      const metaState = new URL(started.headers.location).searchParams.get("state")!;

      const res = await marie.get(`/integrations/google/oauth/callback?code=abc&state=${metaState}`).expect(302);

      expect(new URL(res.headers.location).searchParams.get("erreur")).toBe("oauth-state-invalid");
      expect(google.calls).toHaveLength(0);
    });

    it("un droit retiré pendant la connexion ramène vers la page avec l'erreur, sans appeler Google", async () => {
      const state = await startConnection(marie, clientA);
      await db.userFeature.deleteMany({ where: { user_id: ids.marie } });

      const res = await marie.get(`/integrations/google/oauth/callback?code=abc&state=${state}`).expect(302);

      expectBack(res.headers.location, { erreur: "missing-feature" });
      expect(google.calls).toHaveLength(0);
    });

    it("un code refusé par Google ramène vers la page avec google-connection-failed, sans rien créer", async () => {
      google.on("POST", "oauth2.googleapis.com/token", { error: "invalid_grant" }, 400);

      const res = await connectGoogle(marie, clientA);

      expectBack(res.headers.location, { erreur: "google-connection-failed" });
      expect(await db.integration.count()).toBe(0);
    });

    it("un Google indisponible ramène vers la page avec google-unavailable", async () => {
      google.on("POST", "oauth2.googleapis.com/token", { error: "backend_error" }, 503);

      const res = await connectGoogle(marie, clientA);

      expectBack(res.headers.location, { erreur: "google-unavailable" });
      expect(await db.integration.count()).toBe(0);
    });
  });

  describe("liste des Intégrations Google", () => {
    it("liste les Intégrations Google du Client, sans aucun jeton, et dit que Google est configuré", async () => {
      google.givenConsent({ sub: "google-marie", email: "marie@gmail.com", refreshToken: "refresh-marie" });
      await connectGoogle(marie, clientA);

      const res = await marie.get(`/integrations/google?clientId=${clientA}`).expect(200);

      expect(res.body.enabled).toBe(true);
      expect(res.body.integrations).toHaveLength(1);
      expect(res.body.integrations[0]).toMatchObject({ provider: "GOOGLE", external_user_id: "google-marie", status: "ACTIVE" });
      expect(JSON.stringify(res.body)).not.toMatch(/access_token|refresh_token|access-google|refresh-marie/);
    });

    it("refuse la liste sans reviews.manage", async () => {
      const res = await paul.get(`/integrations/google?clientId=${clientA}`).expect(403);
      expect(res.body.type).toBe("missing-feature");
    });

    it("les Intégrations Google n'apparaissent pas dans la liste des Intégrations Meta", async () => {
      google.givenConsent({ sub: "google-marie", email: "marie@gmail.com", refreshToken: "refresh-marie" });
      await connectGoogle(marie, clientA);

      const res = await paul.get(`/integrations?clientId=${clientA}`).expect(200);

      expect(res.body).toEqual([]);
    });
  });

  it("le renouvellement des jetons Meta ignore les Intégrations Google, même proches de l'expiration", async () => {
    google.givenConsent({ sub: "google-marie", email: "marie@gmail.com", refreshToken: "refresh-marie" });
    await connectGoogle(marie, clientA);

    await app.get(TokenRefreshJob).refreshExpiringTokens();

    expect(graph.calls).toHaveLength(0);
    expect((await db.integration.findFirstOrThrow()).status).toBe("ACTIVE");
  });
});
