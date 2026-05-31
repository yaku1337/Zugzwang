import { Chess } from "chess.js";

export type LastMove = { from: string; to: string; san: string } | null;

export function parseLastMove(pgn: string): LastMove {
  if (!pgn) return null;
  try {
    const c = new Chess();
    c.loadPgn(pgn);
    const hist = c.history({ verbose: true });
    const last = hist[hist.length - 1];
    if (!last) return null;
    return { from: last.from, to: last.to, san: last.san };
  } catch {
    return null;
  }
}

export type MovePair = { ply: number; white: string; black?: string };

export function pairMoves(pgn: string): MovePair[] {
  if (!pgn) return [];
  try {
    const c = new Chess();
    c.loadPgn(pgn);
    const sans = c.history();
    const pairs: MovePair[] = [];
    for (let i = 0; i < sans.length; i += 2) {
      pairs.push({ ply: i / 2 + 1, white: sans[i], black: sans[i + 1] });
    }
    return pairs;
  } catch {
    return [];
  }
}

const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Positive = White hat mehr Material, negativ = Schwarz. */
export function materialDiff(fen: string): number {
  const board = fen.split(" ")[0] ?? "";
  let diff = 0;
  for (const ch of board) {
    if (/[a-z]/.test(ch)) diff -= PIECE_VALUE[ch] ?? 0;
    else if (/[A-Z]/.test(ch)) diff += PIECE_VALUE[ch.toLowerCase()] ?? 0;
  }
  return diff;
}

/**
 * Geschlagene Figuren je Farbe, abgeleitet aus der echten Zughistorie.
 * Behandelt Bauernumwandlungen korrekt (anders als ein FEN-Diff zur Startstellung).
 *
 * `white` enthält geschlagene WEISSE Figuren (die Schwarz erbeutet hat),
 * `black` enthält geschlagene SCHWARZE Figuren (die Weiß erbeutet hat).
 * Sortiert nach Wert absteigend (Dame zuerst).
 */
export type CapturedSet = { white: string[]; black: string[] };
const SORT_ORDER: Record<string, number> = { q: 5, r: 4, b: 3, n: 2, p: 1 };

export function capturedPieces(pgn: string): CapturedSet {
  const out: CapturedSet = { white: [], black: [] };
  if (!pgn) return out;
  try {
    const c = new Chess();
    c.loadPgn(pgn);
    for (const m of c.history({ verbose: true })) {
      if (!m.captured) continue;
      // m.color = Farbe des Ziehenden → geschlagen wurde die andere Farbe.
      if (m.color === "w") out.black.push(m.captured);
      else out.white.push(m.captured);
    }
    out.white.sort((a, b) => (SORT_ORDER[b] ?? 0) - (SORT_ORDER[a] ?? 0));
    out.black.sort((a, b) => (SORT_ORDER[b] ?? 0) - (SORT_ORDER[a] ?? 0));
  } catch {
    /* ignore */
  }
  return out;
}

/** Königsfeld der Seite, die am Zug ist (für Schach-Highlight). */
export function kingSquareInCheck(fen: string): string | null {
  try {
    const c = new Chess(fen);
    if (!c.inCheck()) return null;
    const turn = c.turn();
    const board = c.board();
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const sq = board[r][f];
        if (sq && sq.type === "k" && sq.color === turn) {
          return String.fromCharCode(97 + f) + (8 - r);
        }
      }
    }
  } catch {
    /* ignore */
  }
  return null;
}
