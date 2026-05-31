import { PERSONALITY_LABELS, STRENGTH_LABELS } from "@/lib/chess-prompts";
import { Loader2 } from "lucide-react";

export const STATUS_LABEL: Record<string, string> = {
  active: "Läuft",
  checkmate_win: "Matt — du gewinnst!",
  checkmate_loss: "Matt — du verlierst",
  draw: "Remis",
  stalemate: "Patt",
  resigned: "Aufgegeben",
};

type Props = {
  status: string;
  isPlayerTurn: boolean;
  aiThinking: boolean;
  inCheck: boolean;
  personality: string;
  strength: string;
  language: string;
  opponentMode: string;
  /** Beibehalten für Kompatibilität; Anzeige läuft jetzt über PlayerPanel. */
  materialDiff: number;
};

export function StatusBar({
  status,
  isPlayerTurn,
  aiThinking,
  inCheck,
  personality,
  strength,
  language,
  opponentMode,
}: Props) {
  const statusText =
    status === "active"
      ? aiThinking
        ? "KI denkt nach…"
        : isPlayerTurn
          ? "Du bist am Zug"
          : "KI ist am Zug"
      : (STATUS_LABEL[status] ?? status);

  const personalityLabel =
    PERSONALITY_LABELS[personality as keyof typeof PERSONALITY_LABELS] ?? personality;
  const strengthLabel = STRENGTH_LABELS[strength as keyof typeof STRENGTH_LABELS] ?? strength;

  return (
    <div
      className="mx-auto flex w-full max-w-[640px] flex-wrap items-center justify-between gap-3 rounded-md px-4 py-2.5"
      style={{
        backgroundColor: "var(--royale-surface)",
        border: "1px solid var(--royale-border)",
      }}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {status === "active" ? (
          <span className="royale-pulse-dot" aria-hidden />
        ) : (
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: "var(--royale-text-faint)" }}
            aria-hidden
          />
        )}
        <span
          className="font-royal truncate text-[12px] font-semibold"
          style={{ color: "var(--royale-text)" }}
        >
          {statusText}
        </span>
        {aiThinking && (
          <Loader2
            className="h-3.5 w-3.5 animate-spin"
            style={{ color: "var(--royale-gold-light)" }}
          />
        )}
        {inCheck && status === "active" && (
          <span
            className="font-display rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
            style={{
              backgroundColor: "rgba(192,57,43,0.15)",
              color: "#ff6b6b",
              border: "1px solid rgba(192,57,43,0.4)",
            }}
          >
            Schach
          </span>
        )}
      </div>
      <div
        className="flex flex-wrap items-center gap-1.5 text-[10px]"
        style={{ color: "var(--royale-text-muted)" }}
      >
        <RoyaleChip>{personalityLabel}</RoyaleChip>
        <RoyaleChip>{strengthLabel}</RoyaleChip>
        <RoyaleChip>{language.toUpperCase()}</RoyaleChip>
        <RoyaleChip>{opponentMode === "llm" ? "LLM" : "Engine + LLM"}</RoyaleChip>
      </div>
    </div>
  );
}

function RoyaleChip({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="font-display rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]"
      style={{
        backgroundColor: "var(--royale-surface-2)",
        border: "1px solid var(--royale-border)",
        color: "var(--royale-text-muted)",
      }}
    >
      {children}
    </span>
  );
}
