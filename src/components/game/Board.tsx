import type { LastMove } from "@/lib/chess-helpers";
import { Board2D } from "./boards/Board2D";
import { Board3D } from "./boards/Board3D";

export type BoardStyle = "2d" | "3d";

type Props = {
  fen: string;
  playerColor: "white" | "black";
  lastMove: LastMove;
  checkSquare: string | null;
  canDrag: boolean;
  onMove: (from: string, to: string) => boolean;
  boardId: string;
  style: BoardStyle;
};

export function Board({ style, ...rest }: Props) {
  return style === "3d" ? <Board3D {...rest} /> : <Board2D {...rest} />;
}
