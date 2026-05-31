/**
 * Floating speech-bubble overlay that surfaces the latest AI personality
 * comment over the board area. Auto-dismisses after a few seconds, animates
 * gently in/out, and skaliert die Auffälligkeit nach Severity — Blunder
 * werden mit knalligem Rot + Shake nach vorne gerückt.
 */
import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Sparkles, X, Flame, AlertTriangle, Crown } from "lucide-react";

export type BubbleSeverity = "casual" | "check" | "blunder" | "endgame";

type Props = {
  /** Unique key of the comment (e.g. message id). Changing it triggers a fresh show. */
  commentKey: string | null;
  text: string | null;
  severity?: BubbleSeverity;
  /** Auto-dismiss timeout in ms. */
  durationMs?: number;
};

const STYLES: Record<
  BubbleSeverity,
  {
    border: string;
    glow: string;
    label: string;
    labelColor: string;
    Icon: typeof Sparkles;
    shake: boolean;
  }
> = {
  casual: {
    border: "var(--royale-border)",
    glow: "color-mix(in oklab, var(--royale-gold) 18%, transparent)",
    label: "KI",
    labelColor: "var(--royale-gold-light)",
    Icon: Sparkles,
    shake: false,
  },
  check: {
    border: "rgba(212, 160, 23, 0.7)",
    glow: "rgba(212, 160, 23, 0.45)",
    label: "Schach!",
    labelColor: "var(--royale-gold-light)",
    Icon: AlertTriangle,
    shake: false,
  },
  blunder: {
    border: "rgba(220, 80, 70, 0.85)",
    glow: "rgba(220, 80, 70, 0.55)",
    label: "Patzer",
    labelColor: "#ff8a7a",
    Icon: Flame,
    shake: true,
  },
  endgame: {
    border: "rgba(212, 160, 23, 0.8)",
    glow: "rgba(212, 160, 23, 0.5)",
    label: "Finale",
    labelColor: "var(--royale-gold-light)",
    Icon: Crown,
    shake: false,
  },
};

export function CommentBubble({ commentKey, text, severity = "casual", durationMs = 9000 }: Props) {
  const [visibleKey, setVisibleKey] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!commentKey || !text) return;
    setVisibleKey(commentKey);
    setDismissed(false);
    const t = setTimeout(() => setDismissed(true), durationMs);
    return () => clearTimeout(t);
  }, [commentKey, text, durationMs]);

  if (!visibleKey || !text || dismissed) return null;

  const s = STYLES[severity];
  const isHot = severity === "blunder";

  return (
    <div
      key={visibleKey}
      className={`royale-bubble ${s.shake ? "royale-bubble-shake" : ""} pointer-events-auto absolute left-1/2 top-3 z-30 -translate-x-1/2 ${
        isHot ? "w-[min(94%,460px)]" : "w-[min(92%,420px)]"
      }`}
    >
      <div
        className="relative rounded-2xl px-4 py-3 pr-9 leading-relaxed shadow-2xl backdrop-blur-md"
        style={{
          backgroundColor: "color-mix(in oklab, var(--royale-surface) 90%, transparent)",
          border: `1px solid ${s.border}`,
          color: "var(--royale-text)",
          boxShadow: `0 14px 40px -12px rgba(0,0,0,0.7), 0 0 0 1px ${s.glow}, 0 0 30px -6px ${s.glow}`,
          fontSize: isHot ? 14 : 13,
        }}
      >
        <div
          className="font-display mb-1 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em]"
          style={{ color: s.labelColor }}
        >
          <s.Icon className="h-3.5 w-3.5" />
          {s.label}
        </div>
        <div
          className="prose prose-sm dark:prose-invert max-w-none leading-snug"
          style={{ fontSize: isHot ? 14 : 13 }}
        >
          <ReactMarkdown>{text}</ReactMarkdown>
        </div>
        <button
          onClick={() => setDismissed(true)}
          aria-label="Schließen"
          className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-md opacity-60 transition hover:opacity-100"
          style={{ color: "var(--royale-text-muted)" }}
        >
          <X className="h-3.5 w-3.5" />
        </button>
        <div
          className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45"
          style={{
            backgroundColor: "color-mix(in oklab, var(--royale-surface) 90%, transparent)",
            borderRight: `1px solid ${s.border}`,
            borderBottom: `1px solid ${s.border}`,
          }}
        />
      </div>
    </div>
  );
}
