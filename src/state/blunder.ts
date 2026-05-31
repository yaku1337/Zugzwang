/**
 * Blunder detection via material difference comparison.
 * Pure logic, zero side-effects.
 */

export type BlunderResult = {
  isBlunder: boolean;
  /** Material lost by the player (positive = player lost material) */
  matLoss: number;
};

/**
 * Compares previous and current material difference to detect blunders.
 *
 * @param prevMaterialDiff  Material diff before the move (positive = white leads)
 * @param newMaterialDiff   Material diff after the move
 * @param playerColor       "white" | "black"
 */
export function detectBlunder(
  prevMaterialDiff: number,
  newMaterialDiff: number,
  playerColor: "white" | "black",
): BlunderResult {
  const playerIsWhite = playerColor === "white";
  // Convert global diff to player-relative diff
  const prevPlayerMat = playerIsWhite ? prevMaterialDiff : -prevMaterialDiff;
  const newPlayerMat = playerIsWhite ? newMaterialDiff : -newMaterialDiff;
  const delta = prevPlayerMat - newPlayerMat; // positive = player lost material

  return {
    isBlunder: delta >= 2, // lost 2+ pawns worth
    matLoss: delta,
  };
}
