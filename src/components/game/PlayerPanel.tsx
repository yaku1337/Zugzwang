/**
 * Spieler-Panel im Royale-Stil.
 * Reine Präsentation — alle Daten kommen als Props.
 */
import { CapturedPieces } from "./CapturedPieces";
import { MaterialBar } from "./MaterialBar";

type Props = {
  title: string; // z.B. "Schwarz (KI)"
  name: string; // Anzeigename
  subline?: string; // z.B. Persönlichkeit/Sprache
  avatar: string; // Emoji oder Initial
  isActive: boolean; // pulsierender Goldring
  timerText?: string; // statisch in Phase 1
  /** Welche Farbe ist DIESER Panel-Spieler. */
  color: "white" | "black";
  /** Figuren, die DIESER Spieler geschlagen hat (gehören der Gegenfarbe an). */
  capturedByMe: string[];
  /** Material-Diff aus Sicht von Weiß (positiv = Weiß führt). */
  materialDiff: number;
};

export function PlayerPanel({
  title,
  name,
  subline,
  avatar,
  isActive,
  timerText,
  color,
  capturedByMe,
  materialDiff,
}: Props) {
  // Geschlagene Figuren der GEGNERISCHEN Farbe (das sind die, die ich geschlagen habe).
  const capturedColor: "white" | "black" = color === "white" ? "black" : "white";

  return (
    <div className="royale-surface overflow-hidden rounded-2xl">
      <div
        className="font-display border-b px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.12em]"
        style={{
          backgroundColor: "var(--royale-surface-2)",
          borderColor: "var(--royale-border)",
          color: "var(--royale-gold-light)",
        }}
      >
        {title}
      </div>

      <div className="flex flex-col gap-2.5 p-3.5">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-2 text-lg ${isActive ? "royale-avatar-active" : ""}`}
            style={{
              backgroundColor: "var(--royale-surface-3)",
              borderColor: "var(--royale-border)",
            }}
          >
            {avatar}
          </div>
          <div className="min-w-0 flex-1">
            <div
              className="font-display truncate text-[13px] font-semibold"
              style={{ color: "var(--royale-text)" }}
            >
              {name}
            </div>
            {subline && (
              <div className="truncate text-[11px]" style={{ color: "var(--royale-text-muted)" }}>
                {subline}
              </div>
            )}
          </div>
        </div>

        <div
          className="rounded-md px-3 py-2 text-center font-mono text-[20px] font-bold tracking-[0.06em] transition-colors"
          style={{
            backgroundColor: "var(--royale-surface-3)",
            border: `1px solid ${isActive ? "var(--royale-gold)" : "var(--royale-border)"}`,
            color: isActive ? "var(--royale-gold-light)" : "var(--royale-text)",
          }}
        >
          {timerText ?? "—:—"}
        </div>

        <div>
          <div
            className="mb-1 text-[10px] uppercase tracking-[0.1em]"
            style={{ color: "var(--royale-text-faint)" }}
          >
            Geschlagene Figuren
          </div>
          <CapturedPieces capturedColor={capturedColor} pieces={capturedByMe} />
        </div>
      </div>

      <MaterialBar diff={materialDiff} perspective={color} />
    </div>
  );
}
