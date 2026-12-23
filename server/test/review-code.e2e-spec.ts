import type { INestApplication } from "@nestjs/common";
import { createHash } from "node:crypto";
import request from "supertest";
import { DatabaseService } from "../src/core/database/database.service";
import { createTestApp, resetDatabase } from "./support/app";
import { loginAs } from "./support/auth";

// le code que l'agence donne à Meta, et l'Utilisateur client de démo qu'il ouvre
const CODE = "k3V9q-Zr8Lw2-Tb6Ny4-Hp1Jx7-Md5Fs0";
const DEMO_EMAIL = "testeur-meta@eness.fr";

describe("Accès de revue par code (HTTP)", () => {
  describe("accès de revue activé", () => {
    let app: INestApplication;
    let db: DatabaseService;

    beforeAll(async () => {
      process.env.REVIEW_ACCESS_CODE_SHA256 = createHash("sha256").update(CODE).digest("hex");
      process.env.REVIEW_ACCESS_EMAIL = DEMO_EMAIL;
      app = await createTestApp();
      db = app.get(DatabaseService);
    });

    beforeEach(async () => {
      await resetDatabase(db);
      await db.user.create({ data: { email: DEMO_EMAIL, name: "Testeur Meta", type: "CLIENT" } });
    });

    afterAll(async () => {
      await app.close();
      process.env.REVIEW_ACCESS_CODE_SHA256 = "";
      process.env.REVIEW_ACCESS_EMAIL = "";
    });

    it("ouvre une session pour l'Utilisateur de démo avec le bon code", async () => {
      const agent = request.agent(app.getHttpServer());

      const res = await agent.post("/auth/review-code").send({ code: CODE }).expect(200);

      expect(res.body).toMatchObject({ email: DEMO_EMAIL, type: "CLIENT" });
      expect(res.headers["set-cookie"]?.[0] ?? "").toMatch(/^md_session=/);
      const me = await agent.get("/auth/me").expect(200);
      expect(me.body.email).toBe(DEMO_EMAIL);
      expect((await db.session.findFirstOrThrow()).method).toBe("REVIEW_CODE");
    });

    it("refuse une requête sans code comme un mauvais code", async () => {
      const res = await request(app.getHttpServer()).post("/auth/review-code").send({}).expect(401);
      expect(res.body.type).toBe("review-code-invalid");
    });

    it("refuse un mauvais code, sans ouvrir de session", async () => {
      const res = await request(app.getHttpServer()).post("/auth/review-code").send({ code: "mauvais-code" }).expect(401);

      expect(res.body.type).toBe("review-code-invalid");
      expect(res.headers["set-cookie"]).toBeUndefined();
      expect(await db.session.count()).toBe(0);
    });

    describe("garde-fous", () => {
      async function expectRefused() {
        const res = await request(app.getHttpServer()).post("/auth/review-code").send({ code: CODE }).expect(401);
        expect(res.body.type).toBe("review-code-invalid");
        expect(res.headers["set-cookie"]).toBeUndefined();
        expect(await db.session.count()).toBe(0);
      }

      it("refuse le bon code s'il désigne un Utilisateur agence", async () => {
        await db.user.update({ where: { email: DEMO_EMAIL }, data: { type: "AGENCY" } });
        await expectRefused();
      });

      it("refuse le bon code si l'Utilisateur de démo est désactivé", async () => {
        await db.user.update({ where: { email: DEMO_EMAIL }, data: { disabled_at: new Date() } });
        await expectRefused();
      });

      it("refuse le bon code si l'Utilisateur de démo n'existe pas", async () => {
        await db.user.delete({ where: { email: DEMO_EMAIL } });
        await expectRefused();
      });

      it("désactiver l'Utilisateur de démo dans l'Administration coupe sa session ouverte", async () => {
        const testeur = request.agent(app.getHttpServer());
        const { body: demo } = await testeur.post("/auth/review-code").send({ code: CODE }).expect(200);
        await db.user.create({ data: { email: "alice@agence.fr", name: "Alice", type: "AGENCY" } });

        await (await loginAs(app, "alice@agence.fr")).post(`/admin/users/${demo.id}/disable`).expect(200);

        await testeur.get("/auth/me").expect(401);
      });
    });
  });

  describe("accès de revue non configuré", () => {
    let app: INestApplication;

    beforeAll(async () => {
      process.env.REVIEW_ACCESS_CODE_SHA256 = "";
      process.env.REVIEW_ACCESS_EMAIL = "";
      app = await createTestApp();
    });

    afterAll(async () => {
      await app.close();
    });

    it("n'existe pas : 404", async () => {
      await request(app.getHttpServer()).post("/auth/review-code").send({ code: CODE }).expect(404);
    });
  });
});
