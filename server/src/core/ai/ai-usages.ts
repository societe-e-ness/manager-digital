/**
 * Les Usages IA et leurs réglages : le seul endroit où l'on choisit le modèle d'un usage.
 * Un module ne choisit jamais ces réglages, il nomme seulement son Usage IA.
 */
export const AI_USAGES = {
  // Réponses suggérées aux Avis (#46) : Haiku, choisi par le test du 2026-12-08, fait sans réflexion
  suggestedReplies: { model: "claude-haiku-5-5", maxTokens: 1000, thinking: false },
} as const;

export type AiUsage = keyof typeof AI_USAGES;
