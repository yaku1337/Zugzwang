import type { Strength } from "@/lib/chess-prompts";
import type { EngineOptions } from "./types";

/**
 * Maps the in-app strength buckets to Stockfish UCI parameters.
 * Skill Level: 0 (weakest) .. 20 (strongest).
 */
export function strengthToStockfish(s: Strength): EngineOptions {
  switch (s) {
    case "beginner":
      return { skill: 2, movetimeMs: 200 };
    case "club":
      return { skill: 10, movetimeMs: 600 };
    case "strong":
      return { skill: 20, movetimeMs: 1500 };
  }
}
