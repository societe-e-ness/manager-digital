import { assertNoUnexpectedCalls, interceptHost, jsonResponse, releaseHost } from "./network";

const ANTHROPIC_HOST = "api.anthropic.com";

/** Une requête reçue par le faux fournisseur : le corps JSON envoyé par le SDK. */
export interface AnthropicCall {
  path: string;
  body: Record<string, unknown>;
}

interface ReplyOptions {
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  stopReason?: string;
}

interface Reply {
  status: number;
  body: unknown;
}

/**
 * Un faux fournisseur Anthropic : il répond, dans l'ordre, les réponses déclarées avec `reply()`.
 * Tout appel en trop est refusé et signalé par `assertNoUnexpectedCalls()` : rien ne part vers le vrai Anthropic.
 */
export class FakeAnthropic {
  readonly calls: AnthropicCall[] = [];
  private replies: Reply[] = [];

  install() {
    this.calls.length = 0;
    this.replies = [];
    interceptHost(ANTHROPIC_HOST, ({ method, url, body }) => {
      if (method !== "POST" || url.pathname !== "/v1/messages") return undefined;
      const reply = this.replies.shift();
      if (!reply) return undefined;
      this.calls.push({ path: url.pathname, body: body ? (JSON.parse(body) as Record<string, unknown>) : {} });
      return jsonResponse(reply.body, reply.status);
    });
  }

  uninstall() {
    releaseHost(ANTHROPIC_HOST);
  }

  /** Déclare une réponse réussie dont le texte est `output` en JSON (sortie structurée). */
  replyWith(output: unknown, options: ReplyOptions = {}) {
    return this.replyWithText(JSON.stringify(output), options);
  }

  /** Déclare une réponse dont le texte est donné tel quel : JSON incomplet (réponse coupée), invalide… */
  replyWithText(
    text: string,
    { model = "claude-haiku-5-5", inputTokens = 120, outputTokens = 80, stopReason = "end_turn" }: ReplyOptions = {},
  ) {
    this.replies.push({
      status: 200,
      body: {
        id: `msg_test_${this.replies.length}`,
        type: "message",
        role: "assistant",
        model,
        content: [{ type: "text", text }],
        stop_reason: stopReason,
        stop_sequence: null,
        usage: { input_tokens: inputTokens, output_tokens: outputTokens },
      },
    });
    return this;
  }

  /** Déclare une erreur du fournisseur, au format des erreurs de l'API Anthropic (401 : clé refusée…). */
  replyWithError(status: number, type: string, message: string) {
    this.replies.push({ status, body: { type: "error", error: { type, message } } });
    return this;
  }

  assertNoUnexpectedCalls() {
    assertNoUnexpectedCalls();
  }
}
