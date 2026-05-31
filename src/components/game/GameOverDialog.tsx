import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { createGame } from "@/lib/games.functions";
import { toast } from "sonner";
import { Loader2, Repeat, Home } from "lucide-react";
import { STATUS_LABEL } from "./StatusBar";

type Settings = {
  player_color: "white" | "black";
  strength: "beginner" | "club" | "strong";
  personality: "coach" | "buddy" | "grandmaster" | "sarcastic";
  language: "de" | "en";
  ai_comments_enabled?: boolean;
};

type Props = {
  open: boolean;
  status: string;
  settings: Settings;
  /** Anzahl Halbzüge im Spiel (für Stats-Karte). */
  ply?: number;
};

const SUBLINES: Record<string, string> = {
  checkmate_win: "Glückwunsch — ein königlicher Sieg.",
  checkmate_loss: "Knapp daneben — Revanche?",
  draw: "Ehrenvolles Remis.",
  stalemate: "Patt — keine Züge mehr.",
  resigned: "Du hast die Partie aufgegeben.",
};

function crownFor(status: string): string {
  if (status === "checkmate_win") return "♛";
  if (status === "checkmate_loss") return "♚";
  if (status === "resigned") return "🏳";
  return "⚖";
}

export function GameOverDialog({ open, status, settings, ply = 0 }: Props) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const create = useServerFn(createGame);
  const [loading, setLoading] = useState(false);

  async function rematch() {
    setLoading(true);
    try {
      const res = await create({ data: settings });
      qc.invalidateQueries({ queryKey: ["games"] });
      navigate({ to: "/game/$gameId", params: { gameId: res.gameId } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Revanche fehlgeschlagen");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open}>
      <DialogContent
        className="theme-royale max-w-sm border-0 p-0 sm:max-w-sm [&>button]:hidden"
        onPointerDownOutside={(e) => e.preventDefault()}
        style={{
          backgroundColor: "var(--royale-surface)",
          border: "1px solid var(--royale-border)",
          boxShadow: "0 0 80px rgba(212,160,23,0.15), var(--royale-shadow-board)",
        }}
      >
        <div className="px-9 py-10 text-center">
          <div className="royale-float mb-3 text-[60px] leading-none">{crownFor(status)}</div>
          <h2 className="font-royal royale-gold-gradient text-[26px] font-black tracking-[0.06em]">
            {STATUS_LABEL[status] ?? "Partie beendet"}
          </h2>
          <p className="mt-1.5 text-[13px]" style={{ color: "var(--royale-text-muted)" }}>
            {SUBLINES[status] ?? "Lust auf eine Revanche?"}
          </p>

          <div className="my-7 grid grid-cols-2 gap-2.5">
            <StatCard value={String(ply)} label="Halbzüge" />
            <StatCard value="—" label="Spielzeit" />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button
              onClick={() => navigate({ to: "/" })}
              className="font-display inline-flex items-center justify-center gap-2 rounded-md px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors"
              style={{
                backgroundColor: "var(--royale-surface-2)",
                border: "1px solid var(--royale-border)",
                color: "var(--royale-text)",
              }}
            >
              <Home className="h-3.5 w-3.5" />
              Übersicht
            </button>
            <button
              onClick={rematch}
              disabled={loading}
              className="font-display inline-flex items-center justify-center gap-2 rounded-md px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] transition-transform disabled:opacity-60"
              style={{
                background: "linear-gradient(135deg, #d4a017, #b8860b)",
                color: "#0d0c0a",
                boxShadow: "0 4px 16px rgba(212,160,23,0.3)",
              }}
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Repeat className="h-3.5 w-3.5" />
              )}
              Revanche
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <div
      className="rounded-md p-2.5"
      style={{
        backgroundColor: "var(--royale-surface-2)",
        border: "1px solid var(--royale-border)",
      }}
    >
      <div
        className="font-royal text-[20px] font-bold"
        style={{ color: "var(--royale-gold-light)" }}
      >
        {value}
      </div>
      <div
        className="mt-0.5 text-[9px] uppercase tracking-[0.1em]"
        style={{ color: "var(--royale-text-faint)" }}
      >
        {label}
      </div>
    </div>
  );
}
