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
  /** Ne répond jamais : la requête reste en attente jusqu'à son abandon. */
  hang?: boolean;
  /** Corps renvoyé tel quel, même s'il n'est pas du JSON (page d'erreur d'un proxy…). */
  rawBody?: string;
  status: number;
  body: unknown;
  /** En-têtes ajoutés à la réponse, par exemple `retry-after-ms`. */
  headers?: Record<string, string>;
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
    interceptHost(ANTHROPIC_HOST, ({ method, url, body, signal }) => {
      if (method !== "POST" || url.pathname !== "/v1/messages") return undefined;
      const reply = this.replies.shift();
      if (!reply) return undefined;
      this.calls.push({ path: url.pathname, body: body ? (JSON.parse(body) as Record<string, unknown>) : {} });
      if (reply.hang) return neverAnswers(signal);
      const response =
        reply.rawBody === undefined
          ? jsonResponse(reply.body, reply.status)
          : new Response(reply.rawBody, { status: reply.status, headers: { "Content-Type": "application/json" } });
      for (const [name, value] of Object.entries(reply.headers ?? {})) response.headers.set(name, value);
      return response;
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

  /**
   * Déclare une erreur du fournisseur, au format des erreurs de l'API Anthropic (401 : clé refusée, 529 : surcharge…).
   * `retryAfterMs` envoie l'en-tête `retry-after-ms` : le SDK attend ce temps avant de réessayer, au lieu d'environ 1 s.
   */
  replyWithError(status: number, type: string, message: string, { retryAfterMs }: { retryAfterMs?: number } = {}) {
    const headers = retryAfterMs === undefined ? undefined : { "retry-after-ms": String(retryAfterMs) };
    this.replies.push({ status, body: { type: "error", error: { type, message } }, headers });
    return this;
  }

  /** Déclare une réponse 200 dont le corps n'est pas du JSON : le SDK ne peut pas la lire. */
  replyWithUnreadableBody(rawBody = "<html>Bad gateway</html>") {
    this.replies.push({ status: 200, body: undefined, rawBody });
    return this;
  }

  /** Déclare un fournisseur qui ne répond jamais : seul l'abandon de la requête la termine. */
  hang() {
    this.replies.push({ hang: true, status: 0, body: undefined });
    return this;
  }

  assertNoUnexpectedCalls() {
    assertNoUnexpectedCalls();
  }
}

/** Une réponse qui n'arrive jamais : elle échoue seulement quand la requête est abandonnée, comme un vrai fetch. */
function neverAnswers(signal?: AbortSignal) {
  return new Promise<Response>((_, reject) => {
    signal?.addEventListener("abort", () => reject(signal.reason ?? new DOMException("Aborted", "AbortError")), {
      once: true,
    });
  });
}
