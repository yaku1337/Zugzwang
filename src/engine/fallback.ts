import { Chess } from "chess.js";

const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const CENTER = new Set(["d4", "e4", "d5", "e5"]);

/**
 * Smart fallback move generator when Stockfish is unavailable.
 * Prefers captures (weighted by piece value), checks, promotions,
 * and central squares. Skill controls how deterministically it picks.
 *
 * @param fen   Current board position (FEN)
 * @param skill Stockfish skill level (0..20)
 * @returns     UCI string like "e2e4" or empty string if no legal moves
 */
export function smartFallbackUci(fen: string, skill: number): string {
  const c = new Chess(fen);
  const moves = c.moves({ verbose: true });
  if (moves.length === 0) return "";

  const scored = moves.map((m) => {
    let score = Math.random() * 20; // baseline noise
    if (m.captured) {
      score += (PIECE_VALUES[m.captured] ?? 0) * 10;
    }
    if (m.promotion) score += 50;
    if (m.san.includes("+")) score += 15;
    if (m.san.includes("#")) score += 1000;
    if (CENTER.has(m.to)) score += 3;
    return { move: m, score };
  });

  scored.sort((a, b) => b.score - a.score);

  // Higher skill → pick closer to the top candidate
  const poolSize = skill >= 15 ? 1 : skill >= 10 ? 3 : skill >= 5 ? 6 : moves.length;
  const top = scored.slice(0, Math.min(poolSize, scored.length));
  const pick = top[Math.floor(Math.random() * top.length)].move;

  let uci = pick.from + pick.to;
  if (pick.promotion) uci += pick.promotion;
  return uci;
}
