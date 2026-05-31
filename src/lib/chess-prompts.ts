// Backwards-compat re-exports — implementations moved to /src/ai/
export type { Personality, Strength, Language } from "@/ai/personalities";

export { PERSONALITY_LABELS, STRENGTH_LABELS } from "@/ai/personalities";

export { buildSystemPrompt } from "@/ai/prompts";

/** Kept for legacy consumers; the real opponent runs as Stockfish in the browser. */
export function strengthToEngineLevel(s: "beginner" | "club" | "strong"): 0 | 1 | 2 | 3 | 4 {
  return s === "beginner" ? 0 : s === "club" ? 2 : 4;
}
