import { Chessboard } from "react-chessboard";
import { Component, type CSSProperties, type ReactNode } from "react";
import type { LastMove } from "@/lib/chess-helpers";

class ChessboardErrorBoundary extends Component<
  { resetKey: string; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

type Props = {
  fen: string;
  playerColor: "white" | "black";
  lastMove: LastMove;
  checkSquare: string | null;
  canDrag: boolean;
  onMove: (from: string, to: string) => boolean;
  boardId: string;
};

const HIGHLIGHT: CSSProperties = {
  backgroundColor: "color-mix(in oklab, var(--primary) 35%, transparent)",
};
const CHECK_HIGHLIGHT: CSSProperties = {
  backgroundColor: "color-mix(in oklab, var(--destructive) 45%, transparent)",
};

/**
 * "3D"-Look ohne WebGL: CSS-Perspektive auf das Board + Holzrahmen + Bodenschatten.
 * Figuren bleiben react-chessboards SVGs; das Kippen + Frame erzeugt den plastischen Eindruck.
 */
export function Board3D({
  fen,
  playerColor,
  lastMove,
  checkSquare,
  canDrag,
  onMove,
  boardId,
}: Props) {
  const squareStyles: Record<string, CSSProperties> = {};
  if (lastMove) {
    squareStyles[lastMove.from] = HIGHLIGHT;
    squareStyles[lastMove.to] = HIGHLIGHT;
  }
  if (checkSquare) squareStyles[checkSquare] = CHECK_HIGHLIGHT;

  return (
    <div className="mx-auto w-full max-w-[680px]" style={{ perspective: "1400px" }}>
      <div
        className="board-frame rounded-2xl p-4"
        style={{
          transform: "rotateX(22deg)",
          transformStyle: "preserve-3d",
          transformOrigin: "center 70%",
        }}
      >
        <div className="rounded-md overflow-hidden ring-1 ring-black/30">
          <ChessboardErrorBoundary resetKey={fen}>
            <Chessboard
              options={{
                position: fen,
                onPieceDrop: ({ sourceSquare, targetSquare }) =>
                  targetSquare ? onMove(sourceSquare, targetSquare) : false,
                boardOrientation: playerColor,
                allowDragging: canDrag,
                showAnimations: false,
                animationDurationInMs: 0,
                id: boardId,
                squareStyles,
                darkSquareStyle: { backgroundColor: "var(--board-dark)" },
                lightSquareStyle: { backgroundColor: "var(--board-light)" },
              }}
            />
          </ChessboardErrorBoundary>
        </div>
      </div>
    </div>
  );
}
