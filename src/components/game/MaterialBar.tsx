/**
 * Material-Bar mit Gold-Gradient-Fill.
 * `diff` ist der Material-Unterschied aus Sicht von Weiß
 * (positiv = Weiß führt, negativ = Schwarz führt).
 *
 * Wir zeigen es perspektivisch zum aktuellen Spieler:
 * `perspective` = welche Seite ist "ich" (links im Balken).
 */
type Props = {
  diff: number;
  perspective: "white" | "black";
};

export function MaterialBar({ diff, perspective }: Props) {
  // Aus eigener Sicht: positiv = ich führe.
  const ownDiff = perspective === "white" ? diff : -diff;

  // Balken: 50% = ausgeglichen. ±9 = max (eine Dame Vorsprung).
  const pct = Math.max(5, Math.min(95, 50 + (ownDiff / 9) * 45));

  const label =
    ownDiff === 0
      ? "Ausgeglichen"
      : ownDiff > 0
        ? `+${ownDiff} für dich`
        : `+${Math.abs(ownDiff)} für KI`;

  return (
    <div className="px-3.5 pb-3.5">
      <div
        className="mb-1.5 text-[10px] uppercase tracking-[0.1em]"
        style={{ color: "var(--royale-text-faint)" }}
      >
        Material
      </div>
      <div
        className="h-[5px] overflow-hidden rounded-full"
        style={{ backgroundColor: "var(--royale-surface-3)" }}
      >
        <div
          className="royale-material-fill h-full rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-1 text-center text-[10px]" style={{ color: "var(--royale-text-muted)" }}>
        {label}
      </div>
    </div>
  );
}
