import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { z } from "zod";
import { FakeAnthropic } from "../../../test/support/fake-anthropic";
import { ProblemException } from "../common/problems/problem.exception";
import { AiGateway } from "./ai-gateway";

// Le format attendu par un module, par exemple celui des Réponses suggérées
const SuggestedReplies = z.object({
  reponses: z.array(z.string()),
  recommandee: z.number(),
});

const REQUEST = {
  usage: "suggestedReplies" as const,
  system: "Tu rédiges des réponses aux avis Google d'un établissement.",
  prompt: "Propose trois réponses à cet avis.",
  schema: SuggestedReplies,
};

describe("Passerelle IA", () => {
  const anthropic = new FakeAnthropic();
  let gateway: AiGateway;

  beforeEach(() => {
    anthropic.install();
    gateway = new AiGateway(new ConfigService({ ANTHROPIC_API_KEY: "sk-ant-test" }));
  });

  afterEach(() => {
    anthropic.assertNoUnexpectedCalls();
    anthropic.uninstall();
  });

  it("renvoie au module la réponse, le modèle et les tokens d'une réponse conforme", async () => {
    anthropic.replyWith(
      { reponses: ["Merci Camille !", "Merci pour vos 5 étoiles.", "Ravis de vous revoir bientôt."], recommandee: 1 },
      { model: "claude-haiku-5-5", inputTokens: 412, outputTokens: 96 },
    );

    const result = await gateway.generate(REQUEST);

    expect(result).toEqual({
      output: { reponses: ["Merci Camille !", "Merci pour vos 5 étoiles.", "Ravis de vous revoir bientôt."], recommandee: 1 },
      model: "claude-haiku-5-5",
      inputTokens: 412,
      outputTokens: 96,
    });
  });

  it("envoie les Réponses suggérées avec Haiku 5.5, 1 000 tokens au plus, sans réflexion, et le schéma attendu", async () => {
    anthropic.replyWith({ reponses: ["Merci !"], recommandee: 0 });

    await gateway.generate(REQUEST);

    expect(anthropic.calls).toHaveLength(1);
    const sent = anthropic.calls[0].body;
    expect(sent).toMatchObject({
      model: "claude-haiku-5-5",
      max_tokens: 1000,
      thinking: { type: "disabled" },
      output_config: {
        format: {
          type: "json_schema",
          schema: expect.objectContaining({ required: expect.arrayContaining(["reponses", "recommandee"]) }),
        },
      },
    });
  });

  it("passe par le faux fournisseur même si la Passerelle a été créée avant lui (rien ne part vers Anthropic)", async () => {
    anthropic.uninstall();
    const createdBefore = new AiGateway(new ConfigService({ ANTHROPIC_API_KEY: "sk-ant-test" }));
    anthropic.install();
    anthropic.replyWith({ reponses: ["Merci !"], recommandee: 0 });

    await createdBefore.generate(REQUEST);

    expect(anthropic.calls).toHaveLength(1);
  });

  it("écrit une ligne de log par appel réussi, sans le contenu des prompts ni la clé", async () => {
    const log = jest.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    anthropic.replyWith({ reponses: ["Merci !"], recommandee: 0 }, { inputTokens: 412, outputTokens: 96 });

    await gateway.generate(REQUEST);

    expect(log).toHaveBeenCalledTimes(1);
    const line = String(log.mock.calls[0][0]);
    expect(line).toContain("suggestedReplies");
    expect(line).toContain("claude-haiku-5-5");
    expect(line).toContain("412");
    expect(line).toContain("96");
    expect(line).toMatch(/\d+ ms/);
    expect(line).toContain("succès");
    expect(line).not.toContain(REQUEST.system);
    expect(line).not.toContain(REQUEST.prompt);
    expect(line).not.toContain("sk-ant-test");
    log.mockRestore();
  });

  it("répond « IA indisponible » quand le fournisseur refuse la clé, après un seul appel, sans réessai", async () => {
    anthropic.replyWithError(401, "authentication_error", "invalid x-api-key");

    await expect(gateway.generate(REQUEST)).rejects.toMatchObject({ type: "ai-unavailable" });

    expect(anthropic.calls).toHaveLength(1);
  });

  it("renvoie « IA indisponible » au format Problem Details du core, en 503, lisible par un Utilisateur client", async () => {
    anthropic.replyWithError(401, "authentication_error", "invalid x-api-key");

    const error = await gateway.generate(REQUEST).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ProblemException);
    const problem = error as ProblemException;
    expect(problem.getStatus()).toBe(503);
    expect(problem.type).toBe("ai-unavailable");
    expect(problem.title).toBe("IA indisponible");
    expect(problem.message).toBe(
      "La génération par IA n'est pas disponible pour le moment. Réessayez plus tard ou rédigez votre texte vous-même.",
    );
    expect(JSON.stringify(problem)).not.toContain("sk-ant-test");
    expect(JSON.stringify(problem)).not.toContain("x-api-key");
  });

  it("écrit une ligne de log quand le fournisseur refuse la clé, avec la cause, sans la clé ni les prompts", async () => {
    const warn = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    anthropic.replyWithError(401, "authentication_error", "invalid x-api-key");

    await gateway.generate(REQUEST).catch(() => undefined);

    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0][0]);
    expect(line).toContain("suggestedReplies");
    expect(line).toContain("claude-haiku-5-5");
    expect(line).toMatch(/\d+ ms/);
    expect(line).toContain("échec");
    expect(line).toContain("clé refusée");
    expect(line).not.toContain("sk-ant-test");
    expect(line).not.toContain(REQUEST.system);
    expect(line).not.toContain(REQUEST.prompt);
    warn.mockRestore();
  });

  describe("sans clé de fournisseur", () => {
    // les tests chargent .env : une vraie clé qui s'y trouverait ne doit pas fausser ces tests
    const savedKey = process.env.ANTHROPIC_API_KEY;
    let withoutKey: AiGateway;

    beforeEach(() => {
      delete process.env.ANTHROPIC_API_KEY;
      withoutKey = new AiGateway(new ConfigService({}));
    });

    afterEach(() => {
      if (savedKey !== undefined) process.env.ANTHROPIC_API_KEY = savedKey;
    });

    it("indique que la génération est désactivée et répond « IA indisponible » sans appeler le fournisseur", async () => {
      expect(withoutKey.isAvailable()).toBe(false);

      await expect(withoutKey.generate(REQUEST)).rejects.toMatchObject({ type: "ai-unavailable" });

      expect(anthropic.calls).toHaveLength(0);
    });

    it("écrit une ligne de log à chaque appel refusé faute de clé", async () => {
      const warn = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);

      await withoutKey.generate(REQUEST).catch(() => undefined);

      expect(warn).toHaveBeenCalledTimes(1);
      const line = String(warn.mock.calls[0][0]);
      expect(line).toContain("suggestedReplies");
      expect(line).toContain("claude-haiku-5-5");
      expect(line).toMatch(/\d+ ms/);
      expect(line).toContain("échec");
      expect(line).toContain("clé absente");
      warn.mockRestore();
    });
  });
});
