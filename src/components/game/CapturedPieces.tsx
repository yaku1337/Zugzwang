/**
 * Anzeige geschlagener Figuren.
 * Bekommt die Liste der geschlagenen Bauerntypen (z.B. ["q","r","p","p"])
 * und welcher Farbe diese Figuren angehörten.
 */
const UNICODE_WHITE: Record<string, string> = {
  p: "♙",
  n: "♘",
  b: "♗",
  r: "♖",
  q: "♕",
};
const UNICODE_BLACK: Record<string, string> = {
  p: "♟",
  n: "♞",
  b: "♝",
  r: "♜",
  q: "♛",
};

type Props = {
  /** Welcher Farbe die geschlagenen Figuren angehören (für die Glyph-Wahl). */
  capturedColor: "white" | "black";
  /** Liste der geschlagenen Figurentypen, bereits sortiert. */
  pieces: string[];
};

export function CapturedPieces({ capturedColor, pieces }: Props) {
  const glyphs = capturedColor === "white" ? UNICODE_WHITE : UNICODE_BLACK;

  return (
    <div
      className="flex min-h-[28px] flex-wrap items-center gap-[1px] rounded-md px-2 py-1 text-[15px] leading-none"
      style={{
        backgroundColor: "var(--royale-surface-2)",
        border: "1px solid var(--royale-border)",
        color: capturedColor === "white" ? "var(--royale-text)" : "var(--royale-text-muted)",
      }}
      aria-label={`Geschlagene ${capturedColor === "white" ? "weiße" : "schwarze"} Figuren`}
    >
      {pieces.length === 0 ? (
        <span className="text-[11px]" style={{ color: "var(--royale-text-faint)" }}>
          —
        </span>
      ) : (
        pieces.map((p, i) => <span key={i}>{glyphs[p] ?? "?"}</span>)
      )}
    </div>
  );
}
