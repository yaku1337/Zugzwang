import type { EngineEval } from "@/engine/types";
import type { GamePhase } from "./phase";

export type AiMood = "calm" | "excited" | "mocking" | "pitying" | "dominant";

/**
 * Calculates the AI's emotional state based on position evaluation,
 * game phase, and recent events.
 *
 * @param eval_      Engine evaluation (undefined = unknown)
 * @param phase      Current game phase
 * @param isBlunder  Did the opponent just blunder?
 * @param inCheck    Is the player currently in check?
 */
export function calculateMood(
  eval_: EngineEval | undefined,
  phase: GamePhase,
  isBlunder: boolean,
  inCheck: boolean,
): AiMood {
  // Default based on phase
  if (!eval_) {
    if (phase === "endgame") return "calm";
    return "calm";
  }

  const isWinning = eval_.type === "mate" ? eval_.value > 0 : eval_.value > 150;
  const isLosing = eval_.type === "mate" ? eval_.value < 0 : eval_.value < -150;
  const isCrushing = eval_.type === "mate" ? eval_.value > 0 : eval_.value > 500;

  if (isBlunder && isWinning) return "mocking";
  if (inCheck && isWinning) return "dominant";
  if (isCrushing) return "dominant";
  if (isLosing) return "pitying";
  if (phase === "endgame" && isWinning) return "calm";
  if (phase === "opening") return "calm";
  return "excited";
}
