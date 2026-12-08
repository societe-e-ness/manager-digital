import type { INestApplication } from "@nestjs/common";
import { DatabaseService } from "../src/core/database/database.service";
import { createTestApp, resetDatabase } from "./support/app";
import { loginAs } from "./support/auth";
import { asPlugin, connectPlugin } from "./support/plugin";
import { givenFeatures, givenOverride, givenSite } from "./support/rights";

/**
 * Droits d'un Utilisateur client sur un Site, cochés depuis l'Administration : chaque Fonctionnalité
 * cochée est une surcharge ADD propre au Site. Marie est Utilisateur client de la Boulangerie Martin,
 * dont le Site boulangerie-martin.fr ouvre social.read et social.publish (pas social.manage).
 */
describe("Administration : droits d'un Utilisateur client (HTTP)", () => {
  let app: INestApplication;
  let db: DatabaseService;
  let martin: number;
  let durand: number;
  let siteMartin: number;
  let siteDurand: number;
  let marie: number;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DatabaseService);
  });

  beforeEach(async () => {
    await resetDatabase(db);
    martin = (await db.client.create({ data: { name: "Boulangerie Martin" } })).id;
    durand = (await db.client.create({ data: { name: "Garage Durand" } })).id;
    await givenFeatures(db, ["social.manage", "admin.access"]);
    siteMartin = (await givenSite(db, martin, "boulangerie-martin.fr", ["social.read", "social.publish"])).id;
    siteDurand = (await givenSite(db, durand, "garage-durand.fr", ["social.read", "social.publish"])).id;
    await db.user.create({ data: { email: "alice@agence.fr", name: "Alice", type: "AGENCY" } });
    marie = (
      await db.user.create({
        data: { email: "marie@martin.fr", name: "Marie", type: "CLIENT", clients: { create: { client_id: martin } } },
      })
    ).id;
  });

  afterAll(async () => {
    await app.close();
  });

  const setFeatures = async (userId: number, siteId: number, body: object, status: number) => {
    const alice = await loginAs(app, "alice@agence.fr");
    const res = await alice.put(`/admin/users/${userId}/sites/${siteId}/features`).send(body).expect(status);
    return res.body;
  };

  /** Les droits de Marie sur les Sites de la Boulangerie Martin, tels que les montre l'Administration. */
  const rightsOfMarie = async () => {
    const alice = await loginAs(app, "alice@agence.fr");
    const res = await alice.get("/admin/clients").expect(200);
    const client = res.body.find((c: { id: number }) => c.id === martin);
    return client.users.find((u: { id: number }) => u.id === marie).rights;
  };

  /** La route de relance du Plugin WP exige social.publish : 403 sans le droit, 404 (Publication inconnue) avec. */
  const canPublish = async (token: string) => {
    const res = await asPlugin(app, token).post("/plugin/publications/999999/retry");
    if (res.status === 403) return false;
    expect(res.status).toBe(404);
    return true;
  };

  it("cocher social.publish sur un Site permet de diffuser sur ce Site, et plus après l'avoir décochée", async () => {
    const token = await connectPlugin(app, "marie@martin.fr", siteMartin, "boulangerie-martin.fr");
    expect(await canPublish(token)).toBe(false);

    const body = await setFeatures(marie, siteMartin, { features: ["social.publish", "social.read"] }, 200);
    expect(body).toEqual({ site_id: siteMartin, features: ["social.publish", "social.read"] });
    expect(await canPublish(token)).toBe(true);

    await setFeatures(marie, siteMartin, { features: ["social.read"] }, 200);
    expect(await canPublish(token)).toBe(false);
  });

  it("la liste des Clients montre les droits de chaque Utilisateur, Site par Site", async () => {
    const siteVitrine = (await givenSite(db, martin, "vitrine-martin.fr", ["social.read"])).id;
    expect(await rightsOfMarie()).toEqual([
      { site_id: siteMartin, features: [] },
      { site_id: siteVitrine, features: [] },
    ]);

    await setFeatures(marie, siteMartin, { features: ["social.read", "social.publish"] }, 200);
    expect(await rightsOfMarie()).toEqual([
      { site_id: siteMartin, features: ["social.publish", "social.read"] },
      { site_id: siteVitrine, features: [] },
    ]);
  });

  it("ne touche ni aux surcharges REMOVE, ni aux droits pour tous les Sites, ni aux autres Sites", async () => {
    await db.userClient.create({ data: { user_id: marie, client_id: durand } });
    await givenOverride(db, marie, "social.read", "REMOVE", siteMartin);
    await givenOverride(db, marie, "social.read", "ADD", null);
    await givenOverride(db, marie, "social.publish", "ADD", siteDurand);

    await setFeatures(marie, siteMartin, { features: ["social.publish"] }, 200);
    await setFeatures(marie, siteMartin, { features: [] }, 200);

    const overrides = await db.userFeature.findMany({
      where: { user_id: marie },
      select: { site_id: true, effect: true, feature: { select: { slug: true } } },
      orderBy: { id: "asc" },
    });
    expect(overrides).toEqual([
      { site_id: siteMartin, effect: "REMOVE", feature: { slug: "social.read" } },
      { site_id: null, effect: "ADD", feature: { slug: "social.read" } },
      { site_id: siteDurand, effect: "ADD", feature: { slug: "social.publish" } },
    ]);
  });

  it("une Fonctionnalité fermée depuis sur le Site garde sa surcharge, qu'on peut retirer mais pas redonner", async () => {
    await setFeatures(marie, siteMartin, { features: ["social.read", "social.publish"] }, 200);
    // l'agence ferme social.publish sur le Site : la surcharge reste (règle du plafond)
    const alice = await loginAs(app, "alice@agence.fr");
    await alice.patch(`/admin/sites/${siteMartin}`).send({ features: ["social.read"] }).expect(200);
    expect(await rightsOfMarie()).toEqual([{ site_id: siteMartin, features: ["social.publish", "social.read"] }]);

    // renvoyée telle quelle, la liste la garde ; décochée, elle part
    const kept = await setFeatures(marie, siteMartin, { features: ["social.publish", "social.read"] }, 200);
    expect(kept).toEqual({ site_id: siteMartin, features: ["social.publish", "social.read"] });
    const removed = await setFeatures(marie, siteMartin, { features: ["social.read"] }, 200);
    expect(removed).toEqual({ site_id: siteMartin, features: ["social.read"] });

    // et on ne la recoche pas tant qu'elle est fermée
    const res = await setFeatures(marie, siteMartin, { features: ["social.publish", "social.read"] }, 400);
    expect(res).toMatchObject({ type: "user-invalid-request" });
  });

  it.each([
    ["une Fonctionnalité non ouverte sur le Site", { features: ["social.manage"] }],
    ["une Fonctionnalité d'Administration", { features: ["admin.access"] }],
    ["une Fonctionnalité inconnue", { features: ["social.inconnue"] }],
    ["une liste absente", {}],
    ["une liste qui n'en est pas une", { features: "social.read" }],
  ])("refuse %s (400) sans rien changer", async (_, body) => {
    await setFeatures(marie, siteMartin, { features: ["social.read"] }, 200);
    const res = await setFeatures(marie, siteMartin, body, 400);
    expect(res).toMatchObject({ type: "user-invalid-request" });
    expect(await rightsOfMarie()).toEqual([{ site_id: siteMartin, features: ["social.read"] }]);
  });

  it("refuse un Utilisateur agence (409) : il a déjà toutes les Fonctionnalités", async () => {
    const alice = await db.user.findUniqueOrThrow({ where: { email: "alice@agence.fr" } });
    const body = await setFeatures(alice.id, siteMartin, { features: ["social.read"] }, 409);
    expect(body).toMatchObject({ type: "user-is-agency" });
  });

  it("refuse un Utilisateur qui n'est pas rattaché au Client du Site (404)", async () => {
    const body = await setFeatures(marie, siteDurand, { features: ["social.read"] }, 404);
    expect(body).toMatchObject({ type: "user-not-in-client" });
  });

  it("renvoie un 404 si l'Utilisateur ou le Site n'existe pas", async () => {
    expect(await setFeatures(999999, siteMartin, { features: [] }, 404)).toMatchObject({ type: "user-not-found" });
    expect(await setFeatures(marie, 999999, { features: [] }, 404)).toMatchObject({ type: "site-not-found" });
  });

  it("est réservée à l'agence (403)", async () => {
    const marieSession = await loginAs(app, "marie@martin.fr");
    const res = await marieSession
      .put(`/admin/users/${marie}/sites/${siteMartin}/features`)
      .send({ features: ["social.read"] })
      .expect(403);
    expect(res.body).toMatchObject({ type: "agency-only" });
  });
});
