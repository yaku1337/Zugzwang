import { useEffect, useRef } from "react";
import type { MovePair } from "@/lib/chess-helpers";

export function MoveList({ pairs }: { pairs: MovePair[] }) {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [pairs.length]);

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
        Zughistorie
      </div>
      {pairs.length === 0 ? (
        <div className="px-4 py-3 text-[11px]" style={{ color: "var(--royale-text-faint)" }}>
          Noch keine Züge.
        </div>
      ) : (
        <div className="max-h-[280px] overflow-y-auto p-1.5">
          {pairs.map((p, i) => (
            <div
              key={p.ply}
              className="grid grid-cols-[28px_1fr_1fr] gap-1 rounded px-1 py-1 text-[11px]"
              style={{
                backgroundColor: i % 2 === 0 ? "transparent" : "var(--royale-surface-2)",
                color: "var(--royale-text)",
              }}
            >
              <span
                className="flex items-center text-[9px]"
                style={{ color: "var(--royale-text-faint)" }}
              >
                {p.ply}.
              </span>
              <span className="rounded px-1 font-mono">{p.white}</span>
              <span className="rounded px-1 font-mono">{p.black ?? ""}</span>
            </div>
          ))}
          <div ref={endRef} />
        </div>
      )}
    </div>
  );
}
