/**
 * Game-phase detection — pure logic, no side-effects.
 */

export type GamePhase = "opening" | "middlegame" | "endgame";

/**
 * Detects the current phase of a chess game.
 *
 * - **Opening**: first 10 full moves (ply ≤ 20)
 * - **Endgame**: both sides have ≤ 2 heavy pieces (excluding queens)
 *   OR total material value ≤ 20 (excluding kings and pawns)
 * - **Middlegame**: everything else
 */
export function detectPhase(fen: string, ply: number): GamePhase {
  if (ply <= 20) return "opening";

  const [piecePlacement] = fen.split(" ");
  const rows = piecePlacement.split("/");

  let heavyPieces = 0; // rooks + knights + bishops (excluding queens)
  let totalValue = 0;

  for (const row of rows) {
    for (const char of row) {
      if (char >= "1" && char <= "8") continue;
      const piece = char.toLowerCase();
      switch (piece) {
        case "r":
          heavyPieces++;
          totalValue += 5;
          break;
        case "n":
          heavyPieces++;
          totalValue += 3;
          break;
        case "b":
          heavyPieces++;
          totalValue += 3;
          break;
        case "q":
          totalValue += 9;
          break;
      }
    }
  }

  if (heavyPieces <= 4 || totalValue <= 20) return "endgame";
  return "middlegame";
}
