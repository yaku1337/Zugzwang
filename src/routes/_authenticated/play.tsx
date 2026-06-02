import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Coffee, User, Users, Eye, ChevronDown } from "lucide-react";
import { NewGameDialog } from "@/components/NewGameDialog";

export const Route = createFileRoute("/_authenticated/play")({
  head: () => ({
    meta: [{ title: "Spielmodus · Zugzwang" }],
  }),
  component: PlayPage,
});

const MODES = [
  {
    id: "solo",
    title: "SOLO",
    subtitle: "GEGEN DIE KI",
    description:
      "Tritt gegen den Eleganz Großmeister an. Wähle eine Stärke und beweise dich am Brett.",
    icon: User,
    color: "#e5c76b",
  },
  {
    id: "duell",
    title: "DUELL",
    subtitle: "MENSCH & KI",
    description:
      "Zwei Spieler am selben Gerät leiten sich eine Seite — gemeinsam gegen die Engine.",
    icon: Users,
    color: "#c5a059",
  },
  {
    id: "coach",
    title: "KI-COACH",
    subtitle: "MENSCH VS. MENSCH",
    description:
      "Zwei Spieler duellieren sich, die KI beobachtet und zerlegt jeden Zug von beiden.",
    icon: Eye,
    color: "#a08040",
  },
];

function PlayPage() {
  const [hoveredMode, setHoveredMode] = useState<string | null>(null);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden">
      {/* Background image */}
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage:
            "url('https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/5c959886-67fc-4532-9b61-70ac48dcb4e6/id-preview-a8f6ae80--9225035b-1efe-4fba-807b-ccc94bce163e.lovable.app-1780189175256.png')",
        }}
      />
      <div className="pointer-events-none fixed inset-0 bg-black/60" />

      {/* Floating espresso */}
      <div className="absolute right-8 top-8 z-30 animate-bounce">
        <div className="rounded-full bg-amber-900/80 p-3 backdrop-blur-sm">
          <Coffee className="h-8 w-8 text-amber-200" />
        </div>
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center px-6 py-16">
        {/* Logo */}
        <div className="mb-2 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-500/50 bg-black/40 backdrop-blur-sm">
            <span className="text-3xl">♛</span>
          </div>
          <p className="text-xs font-medium tracking-[0.3em] text-amber-400/80 uppercase">
            Das Schachspiel der Millennium
          </p>
        </div>

        <h1 className="mb-2 text-center text-6xl font-bold tracking-tight text-amber-100 md:text-7xl">
          ZUGZWANG
        </h1>
        <p className="mb-12 text-center text-sm tracking-widest text-amber-300/60 uppercase">
          Jeder Zug hat seinen Preis
        </p>

        {/* Mode cards */}
        <div className="grid w-full max-w-4xl grid-cols-1 gap-6 md:grid-cols-3">
          {MODES.map((mode) => {
            const Icon = mode.icon;
            const isHovered = hoveredMode === mode.id;
            return (
              <div
                key={mode.id}
                onMouseEnter={() => setHoveredMode(mode.id)}
                onMouseLeave={() => setHoveredMode(null)}
                className="group relative cursor-pointer rounded-xl border border-white/10 bg-black/40 p-6 backdrop-blur-sm transition-all duration-300 hover:-translate-y-2 hover:border-amber-500/40 hover:bg-black/60"
              >
                <div
                  className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg transition-colors"
                  style={{
                    backgroundColor: isHovered ? mode.color : `${mode.color}33`,
                  }}
                >
                  <Icon
                    className="h-5 w-5 transition-colors"
                    style={{ color: isHovered ? "#000" : mode.color }}
                  />
                </div>

                <h3 className="mb-0.5 text-lg font-bold tracking-tight text-white">{mode.title}</h3>
                <p className="mb-3 text-xs font-semibold tracking-widest text-amber-400/80 uppercase">
                  {mode.subtitle}
                </p>
                <p className="text-sm leading-relaxed text-zinc-400">{mode.description}</p>

                <div className="mt-4 flex items-center gap-1 text-xs font-medium text-amber-500/60 opacity-0 transition-opacity group-hover:opacity-100">
                  <span>Spielen</span>
                  <ChevronDown className="h-3 w-3 rotate-[-90deg]" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Start game button */}
        <div className="mt-12">
          <NewGameDialog />
        </div>
      </div>

      {/* Bottom bar */}
      <div className="absolute bottom-0 left-0 right-0 z-10 border-t border-white/5 bg-black/40 px-6 py-4 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-2">
            <ChevronDown className="h-4 w-4 text-amber-500/60" />
            <span className="text-xs font-medium tracking-wider text-amber-500/60 uppercase">
              Chessboard Triumph
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs text-zinc-500">
            <Link to="/" className="transition-colors hover:text-amber-400">
              Partien
            </Link>
            <Link to="/settings" className="transition-colors hover:text-amber-400">
              Einstellungen
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
