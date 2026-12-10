import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { DatabaseService } from "../src/core/database/database.service";
import { createTestApp, magicLinks, resetDatabase } from "./support/app";
import { loginAs, tokenFromLink } from "./support/auth";
import { FakeAuthEness } from "./support/fake-auth-eness";
import { assertNoUnexpectedCalls } from "./support/network";
import { asPlugin, authorizeParams, connectPlugin, pkce, PLUGIN_CLIENT_ID, pluginRedirectUri } from "./support/plugin";
import { givenOverride, givenSite } from "./support/rights";

describe("Administration : désactiver un Utilisateur (HTTP)", () => {
  let app: INestApplication;
  let db: DatabaseService;
  const auth = new FakeAuthEness();
  let martin: number;
  let siteMartin: number;
  let ids: { alice: number; bob: number; marie: number };

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DatabaseService);
  });

  beforeEach(async () => {
    await resetDatabase(db);
    await auth.install();
    magicLinks(app).sent.length = 0;
    martin = (await db.client.create({ data: { name: "Boulangerie Martin" } })).id;
    siteMartin = (await givenSite(db, martin, "martin.fr", ["social.read"])).id;
    ids = {
      alice: (await db.user.create({ data: { email: "alice@agence.fr", name: "Alice", type: "AGENCY" } })).id,
      bob: (await db.user.create({ data: { email: "bob@agence.fr", name: "Bob", type: "AGENCY" } })).id,
      marie: (
        await db.user.create({
          data: { email: "marie@martin.fr", name: "Marie", type: "CLIENT", clients: { create: { client_id: martin } } },
        })
      ).id,
    };
    await givenOverride(db, ids.marie, "social.read", "ADD", siteMartin);
  });

  afterEach(() => {
    auth.uninstall();
    assertNoUnexpectedCalls();
  });

  afterAll(async () => {
    await app.close();
  });

  const asAlice = () => loginAs(app, "alice@agence.fr");
  const disable = async (id: number, status = 200) => (await (await asAlice()).post(`/admin/users/${id}/disable`).expect(status)).body;
  const enable = async (id: number, status = 200) => (await (await asAlice()).post(`/admin/users/${id}/enable`).expect(status)).body;

  describe("désactiver et réactiver", () => {
    it("désactiver montre l'Utilisateur désactivé ; réactiver le rend actif", async () => {
      const disabled = await disable(ids.bob);
      expect(disabled).toEqual({
        id: ids.bob,
        email: "bob@agence.fr",
        name: "Bob",
        sso_linked: false,
        has_logged_in: false,
        disabled_at: expect.any(String),
      });

      const team = await (await asAlice()).get("/admin/agency-users").expect(200);
      expect(team.body.find((u: { id: number }) => u.id === ids.bob)).toMatchObject({ disabled_at: disabled.disabled_at });

      const enabled = await enable(ids.bob);
      expect(enabled).toMatchObject({ id: ids.bob, disabled_at: null });
    });

    it("désactiver ou réactiver deux fois de suite ne change rien", async () => {
      const first = await disable(ids.bob);
      const second = await disable(ids.bob);
      expect(second.disabled_at).toBe(first.disabled_at);

      await enable(ids.bob);
      expect(await enable(ids.bob)).toMatchObject({ disabled_at: null });
    });

    it("coupe sa session en cours", async () => {
      const bob = await loginAs(app, "bob@agence.fr");
      await bob.get("/auth/me").expect(200);

      await disable(ids.bob);

      const res = await bob.get("/auth/me").expect(401);
      expect(res.body).toMatchObject({ type: "unauthenticated" });
    });
  });

  describe("plus aucune connexion", () => {
    it("un lien reçu avant ne marche plus, et la demande de secours n'envoie rien", async () => {
      const { link } = (await (await asAlice()).post(`/admin/users/${ids.bob}/magic-link`).expect(200)).body;
      await disable(ids.bob);

      const res = await request(app.getHttpServer()).post("/auth/magic-link/verify").send({ token: tokenFromLink(link) }).expect(401);
      expect(res.body).toMatchObject({ type: "magic-link-invalid" });

      const sentBefore = magicLinks(app).sent.length;
      await request(app.getHttpServer()).post("/auth/magic-link").send({ email: "bob@agence.fr" }).expect(204);
      expect(magicLinks(app).sent.length).toBe(sentBefore);
    });

    it("la connexion SSO est refusée et renvoie vers la connexion du front avec user-disabled", async () => {
      auth.addAccount({ sub: "sub-bob", email: "bob@agence.fr", type: "staff" });
      await disable(ids.bob);

      const agent = request.agent(app.getHttpServer());
      const login = await agent.get("/auth/sso/login").expect(302);
      const callback = await agent.get(auth.approve(login.headers.location, "sub-bob")).expect(302);

      const url = new URL(callback.headers.location);
      expect(url.pathname).toBe("/connexion");
      expect(url.searchParams.get("erreur")).toBe("user-disabled");
      await agent.get("/auth/me").expect(401);
      // son compte auth.eness n'a pas été relié au passage
      const team = await (await asAlice()).get("/admin/agency-users").expect(200);
      expect(team.body.find((u: { id: number }) => u.id === ids.bob)).toMatchObject({ sso_linked: false });
    });

    it("le jeton du Plugin WP est refusé", async () => {
      const token = await connectPlugin(app, "marie@martin.fr", siteMartin, "martin.fr");
      await asPlugin(app, token).get("/plugin/resources").expect(200);

      await disable(ids.marie);

      await asPlugin(app, token).get("/plugin/resources").expect(401);
    });

    it("un code du Plugin WP obtenu juste avant ne s'échange plus contre un jeton", async () => {
      const server = app.getHttpServer();
      const { verifier, challenge } = pkce();
      const params = authorizeParams(pluginRedirectUri("martin.fr"), challenge);
      const marie = await loginAs(app, "marie@martin.fr");
      const consent = await marie.post("/oauth/consent").send({ ...params, siteId: siteMartin, decision: "allow" }).expect(200);
      const code = new URL(consent.body.redirectTo).searchParams.get("code")!;

      await disable(ids.marie);

      const res = await request(server)
        .post("/oauth/token")
        .type("form")
        .send({ grant_type: "authorization_code", code, redirect_uri: params.redirect_uri, client_id: PLUGIN_CLIENT_ID, code_verifier: verifier })
        .expect(400);
      expect(res.body).toMatchObject({ error: "invalid_grant" });
    });
  });

  describe("réactiver", () => {
    it("la personne se reconnecte et retrouve ses Clients et ses droits", async () => {
      await loginAs(app, "marie@martin.fr");
      const clientsView = async () => (await (await asAlice()).get("/admin/clients").expect(200)).body;
      const before = await clientsView();

      await disable(ids.marie);
      await enable(ids.marie);

      const marie = await loginAs(app, "marie@martin.fr");
      const mine = await marie.get("/me/clients").expect(200);
      expect(mine.body.map((c: { name: string }) => c.name)).toEqual(["Boulangerie Martin"]);
      expect(await clientsView()).toEqual(before);
      const token = await connectPlugin(app, "marie@martin.fr", siteMartin, "martin.fr");
      await asPlugin(app, token).get("/plugin/resources").expect(200);
    });
  });

  describe("règles", () => {
    it("on ne se désactive pas soi-même (409)", async () => {
      const body = await disable(ids.alice, 409);
      expect(body).toMatchObject({ type: "user-is-self" });
    });

    it("un Utilisateur inconnu : 404", async () => {
      expect(await disable(9999, 404)).toMatchObject({ type: "user-not-found" });
      expect(await enable(9999, 404)).toMatchObject({ type: "user-not-found" });
    });

    it("réservé à l'agence (403)", async () => {
      const marie = await loginAs(app, "marie@martin.fr");
      const res = await marie.post(`/admin/users/${ids.bob}/disable`).expect(403);
      expect(res.body).toMatchObject({ type: "agency-only" });
      await marie.post(`/admin/users/${ids.bob}/enable`).expect(403);
    });

    it("on ne renvoie pas de lien à un Utilisateur désactivé (409)", async () => {
      await disable(ids.bob);
      const res = await (await asAlice()).post(`/admin/users/${ids.bob}/magic-link`).expect(409);
      expect(res.body).toMatchObject({ type: "user-disabled" });
    });

    it("on n'invite pas un Utilisateur désactivé dans un autre Client (409), sans le rattacher", async () => {
      const durand = (await db.client.create({ data: { name: "Garage Durand" } })).id;
      await disable(ids.marie);

      const alice = await asAlice();
      const res = await alice.post(`/admin/clients/${durand}/users`).send({ email: "marie@martin.fr", name: "Marie" }).expect(409);
      expect(res.body).toMatchObject({ type: "user-disabled" });

      const clients = await alice.get("/admin/clients").expect(200);
      const users = clients.body.find((c: { id: number }) => c.id === durand).users;
      expect(users).toEqual([]);
    });
  });
});
