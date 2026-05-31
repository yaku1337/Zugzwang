import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listGames, deleteGame } from "@/lib/games.functions";
import { NewGameDialog } from "@/components/NewGameDialog";
import { Trash2 } from "lucide-react";
import { PERSONALITY_LABELS, STRENGTH_LABELS } from "@/lib/chess-prompts";
import { toast } from "sonner";

const gamesQuery = queryOptions({
  queryKey: ["games"],
  queryFn: () => listGames(),
});

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Deine Partien · Zugzwang" },
      { name: "description", content: "Deine laufenden und beendeten Schachpartien gegen die KI." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(gamesQuery),
  component: HomePage,
  errorComponent: ({ error }) => (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <div className="rounded-2xl border border-destructive/40 bg-card p-6 text-sm text-destructive">
        Fehler beim Laden: {error.message}
      </div>
    </div>
  ),
});

type StatusKey = "active" | "checkmate_win" | "checkmate_loss" | "draw" | "stalemate" | "resigned";

const STATUS_STYLE: Record<string, { label: string; cls: string; pulse?: boolean }> = {
  active: {
    label: "Läuft",
    cls: "bg-primary/10 text-primary",
    pulse: true,
  },
  checkmate_win: {
    label: "Gewonnen",
    cls: "bg-emerald-500/10 text-emerald-400",
  },
  checkmate_loss: {
    label: "Verloren",
    cls: "bg-zinc-800 text-zinc-400",
  },
  draw: {
    label: "Remis",
    cls: "bg-zinc-800 text-zinc-400",
  },
  stalemate: {
    label: "Patt",
    cls: "bg-zinc-800 text-zinc-400",
  },
  resigned: {
    label: "Aufgegeben",
    cls: "bg-zinc-800 text-zinc-400",
  },
};

function HomePage() {
  const { data } = useSuspenseQuery(gamesQuery);
  const qc = useQueryClient();
  const del = useServerFn(deleteGame);

  async function handleDelete(id: string) {
    if (!confirm("Diese Partie wirklich löschen?")) return;
    try {
      await del({ data: { gameId: id } });
      qc.invalidateQueries({ queryKey: ["games"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Löschen fehlgeschlagen");
    }
  }

  const games = data.games;

  return (
    <div className="mx-auto flex max-w-6xl flex-col items-center px-6 py-16">
      {/* Hero */}
      <header className="mb-16 w-full max-w-3xl text-center">
        <h1 className="font-display text-5xl font-extrabold tracking-tight md:text-6xl">
          Deine <span className="text-primary">Partien</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
          Setze deine laufenden Duelle gegen die KI fort oder analysiere deine vergangenen Siege.
        </p>
        <div className="mt-8 flex justify-center">
          <NewGameDialog />
        </div>
      </header>

      {games.length === 0 ? (
        <div className="flex w-full max-w-md flex-col items-center rounded-2xl border border-dashed border-border bg-card/40 px-6 py-16 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-primary/30 text-2xl text-primary">
            ♞
          </div>
          <p className="font-display text-lg font-semibold">Noch keine Partien</p>
          <p className="mt-1 text-sm text-muted-foreground">Starte deine erste Herausforderung.</p>
        </div>
      ) : (
        <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {games.map((g) => {
            const s = STATUS_STYLE[g.status as StatusKey] ?? {
              label: g.status,
              cls: "bg-zinc-800 text-zinc-400",
            };
            const isActive = g.status === "active";
            const personality =
              PERSONALITY_LABELS[g.personality as keyof typeof PERSONALITY_LABELS] ?? g.personality;
            const strength =
              STRENGTH_LABELS[g.strength as keyof typeof STRENGTH_LABELS] ?? g.strength;
            const mode = g.opponent_mode === "llm" ? "LLM zieht" : "Engine + LLM";

            return (
              <article
                key={g.id}
                className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/50"
              >
                {/* Status badge */}
                <div className="absolute right-4 top-4">
                  <div
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${s.cls}`}
                  >
                    {s.pulse && <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />}
                    {s.label}
                  </div>
                </div>

                <div className="mb-6 pr-24">
                  <p className="mb-1 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                    Du · {g.player_color === "white" ? "Weiß" : "Schwarz"}
                  </p>
                  <h3 className="font-display text-xl font-bold">{personality}</h3>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {strength} · {mode}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <Link
                    to="/game/$gameId"
                    params={{ gameId: g.id }}
                    className={
                      isActive
                        ? "flex-1 rounded-lg bg-foreground py-2.5 text-center text-sm font-bold text-background transition-colors hover:bg-primary hover:text-primary-foreground"
                        : "flex-1 rounded-lg border border-border bg-secondary py-2.5 text-center text-sm font-bold text-foreground transition-colors hover:border-primary hover:text-primary"
                    }
                  >
                    {isActive ? "Fortsetzen" : "Ansehen"}
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(g.id)}
                    aria-label="Partie löschen"
                    className="rounded-lg border border-border p-2.5 text-muted-foreground transition-all hover:border-destructive/40 hover:text-destructive"
                  >
                    <Trash2 className="h-[18px] w-[18px]" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
