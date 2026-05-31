/**
 * Core engine types — zero React dependencies.
 */

/** Centipawn or mate evaluation from the engine perspective. */
export type EngineEval = {
  type: "cp" | "mate";
  /** cp in centipawns, or mate distance in plies.
   *  Positive = engine side is winning.
   *  Negative = engine side is losing.
   */
  value: number;
};

export type BestMoveResult = {
  uci: string; // e.g. "e2e4" or "e7e8q"
  eval?: EngineEval; // undefined when fallback was used
};

export type EngineOptions = {
  skill: number; // 0..20
  movetimeMs: number; // think time in ms
};
