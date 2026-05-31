/**
 * Immutable match-state operations.
 * No React, no side-effects — pure chess.js transformations.
 */

import { Chess } from "chess.js";

export type GameStatus = "active" | "checkmate_win" | "checkmate_loss" | "stalemate" | "draw";

export type MatchSnapshot = {
  fen: string;
  pgn: string;
  status: GameStatus;
  ply: number;
  playerColor: "white" | "black";
  turn: "w" | "b";
  isPlayerTurn: boolean;
};

export type MoveResult = {
  next: MatchSnapshot;
  captured?: string;
  isCheck: boolean;
  isCheckmate: boolean;
  isPromotion: boolean;
};

function computeStatus(chess: Chess, playerColor: "white" | "black"): GameStatus {
  if (chess.isCheckmate()) {
    const loserIsPlayer = (chess.turn() === "w") === (playerColor === "white");
    return loserIsPlayer ? "checkmate_loss" : "checkmate_win";
  }
  if (chess.isStalemate()) return "stalemate";
  if (chess.isDraw() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial())
    return "draw";
  return "active";
}

/**
 * Applies a UCI move to a snapshot and returns the updated state.
 * Throws if the move is illegal.
 */
export function applyMove(snapshot: MatchSnapshot, uci: string): MoveResult {
  const c = new Chess(snapshot.fen);
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promotion = uci.length > 4 ? uci.slice(4, 5) : undefined;

  const move = c.move({ from, to, promotion });
  if (!move) throw new Error(`Illegal move: ${uci}`);

  const status = computeStatus(c, snapshot.playerColor);
  const next: MatchSnapshot = {
    fen: c.fen(),
    pgn: c.pgn(),
    status,
    ply: c.history().length,
    playerColor: snapshot.playerColor,
    turn: c.turn(),
    isPlayerTurn: c.turn() === (snapshot.playerColor === "white" ? "w" : "b"),
  };

  return {
    next,
    captured: move.captured,
    isCheck: c.inCheck(),
    isCheckmate: c.isCheckmate(),
    isPromotion: !!move.promotion,
  };
}
