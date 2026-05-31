import { Chessboard } from "react-chessboard";
import { Component, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { LastMove } from "@/lib/chess-helpers";

/**
 * react-chessboard's <Piece2> occasionally throws "Square width not found" when
 * the dragged piece DOM is removed mid-animation (e.g. position prop changes
 * synchronously after a drop). It's transient — re-mounting the subtree clears
 * it. We catch locally so it doesn't bubble to the route's CatchBoundary and
 * show a "Fehler"-Banner to the user.
 */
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
  componentDidCatch(err: unknown) {
    // eslint-disable-next-line no-console
    console.warn("[Board2D] Chessboard transient error, recovering:", err);
  }
  render() {
    if (this.state.hasError) {
      // Render nothing for one tick; the resetKey change on next FEN re-mounts.
      return null;
    }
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

export function Board2D({
  fen,
  playerColor,
  lastMove,
  checkSquare,
  canDrag,
  onMove,
  boardId,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = (width: number, height: number) => {
      const side = Math.floor(Math.min(width, height));
      if (side > 0) {
        setSize((prev) => (prev === side ? prev : side));
        setError(null);
      } else {
        const rect = el.getBoundingClientRect();
        const parent = el.parentElement?.getBoundingClientRect();
        const msg =
          `Board container has zero size (w=${width}, h=${height}). ` +
          `Rect=${JSON.stringify({ w: rect.width, h: rect.height })}, ` +
          `Parent=${parent ? JSON.stringify({ w: parent.width, h: parent.height }) : "n/a"}.`;
        // eslint-disable-next-line no-console
        console.error("[Board2D]", msg);
        setError(msg);
        setSize(null);
      }
    };

    // Initial sync measure (avoids first-paint race that triggers "Square width not found").
    const r = el.getBoundingClientRect();
    measure(r.width, r.height);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      measure(width, height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const squareStyles: Record<string, CSSProperties> = {};
  if (lastMove) {
    squareStyles[lastMove.from] = HIGHLIGHT;
    squareStyles[lastMove.to] = HIGHLIGHT;
  }
  if (checkSquare) squareStyles[checkSquare] = CHECK_HIGHLIGHT;

  return (
    <div ref={containerRef} className="aspect-square w-full h-full">
      {size && size > 0 ? (
        <div style={{ width: size, height: size }}>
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
              }}
            />
          </ChessboardErrorBoundary>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex h-full w-full items-center justify-center rounded border border-destructive/50 bg-destructive/10 p-4 text-center text-xs text-destructive"
        >
          Brett konnte nicht gerendert werden: {error}
        </div>
      ) : (
        <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
          Brett wird geladen…
        </div>
      )}
    </div>
  );
}
