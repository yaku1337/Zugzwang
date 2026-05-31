import type { EngineEval } from "./types";

/**
 * Converts a raw engine evaluation into a human-readable German sentence
 * suitable for LLM prompts.
 *
 * @example
 *   formatEvalForPrompt({ type: "cp", value: 245 })  // "Du bist 2.5 Bauern im Vorteil."
 *   formatEvalForPrompt({ type: "mate", value: 3 })   // "Matt in 3 — du gewinnst (sehr günstig für dich)."
 *   formatEvalForPrompt({ type: "cp", value: -120 }) // "Du bist 1.2 Bauern im Nachteil."
 *   formatEvalForPrompt({ type: "mate", value: -2 })  // "Matt in 2 — du verlierst (sehr kritisch für dich)."
 */
export function formatEvalForPrompt(ev: EngineEval): string {
  if (ev.type === "mate") {
    const absMate = Math.abs(ev.value);
    const sign = ev.value > 0 ? "gewinnst" : "verlierst";
    const mood = ev.value > 0 ? "günstig" : "kritisch";
    return `Engine-Bewertung: Matt in ${absMate} — du ${sign} (sehr ${mood} für dich).`;
  }

  const pawn = (Math.abs(ev.value) / 100).toFixed(1);
  const sign = ev.value > 0 ? "im Vorteil" : "im Nachteil";
  return `Engine-Bewertung: Du bist ${pawn} Bauern ${sign}.`;
}
