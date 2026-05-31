import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createGame } from "@/lib/games.functions";
import { getMySettings, saveMySettings, type UserGameSettings } from "@/lib/settings.functions";
import {
  PERSONALITY_LABELS,
  STRENGTH_LABELS,
  type Personality,
  type Strength,
  type Language,
} from "@/lib/chess-prompts";
import { MODEL_OPTIONS, DEFAULT_MODEL, type ModelId } from "@/lib/ai-models";
import { toast } from "sonner";
import { Plus, Loader2, Box, Grid2x2, Sparkles } from "lucide-react";

type ColorChoice = "white" | "black" | "random";
type BoardStyle = "2d" | "3d";

export function NewGameDialog() {
  const [open, setOpen] = useState(false);
  const [color, setColor] = useState<ColorChoice>("white");
  const [strength, setStrength] = useState<Strength>("club");
  const [personality, setPersonality] = useState<Personality>("coach");
  const [language, setLanguage] = useState<Language>("de");
  const [boardStyle, setBoardStyle] = useState<BoardStyle>("3d");
  const [model, setModel] = useState<ModelId>(DEFAULT_MODEL);
  const [aiComments, setAiComments] = useState(true);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const create = useServerFn(createGame);
  const fetchSettings = useServerFn(getMySettings);
  const persistSettings = useServerFn(saveMySettings);

  const { data: defaults } = useQuery({
    queryKey: ["my-settings"],
    queryFn: () => fetchSettings(),
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (!defaults) return;
    setColor(defaults.player_color);
    setStrength(defaults.strength);
    setPersonality(defaults.personality);
    setLanguage(defaults.language);
    setBoardStyle(defaults.board_style);
    setModel(defaults.model);
  }, [defaults]);

  async function handleCreate() {
    setLoading(true);
    try {
      const playerColor: "white" | "black" =
        color === "random" ? (Math.random() < 0.5 ? "white" : "black") : color;

      const settings: UserGameSettings = {
        ...(defaults ?? {}),
        player_color: color,
        // Persisted opponent_mode is irrelevant now — opponent is always Stockfish.
        opponent_mode: "engine",
        strength,
        personality,
        language,
        board_style: boardStyle,
        model,
      } as UserGameSettings;

      const [res] = await Promise.all([
        create({
          data: {
            player_color: playerColor,
            strength,
            personality,
            language,
            model,
            ai_comments_enabled: aiComments,
          },
        }),
        persistSettings({ data: settings }).catch((e) => {
          console.error("saveMySettings failed", e);
        }),
      ]);

      qc.setQueryData(["my-settings"], settings);
      qc.invalidateQueries({ queryKey: ["games"] });
      setOpen(false);
      navigate({ to: "/game/$gameId", params: { gameId: res.gameId } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Konnte Partie nicht starten");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="lg"
          className="rounded-full px-10 py-6 text-base font-bold shadow-gold transition-transform hover:scale-105 active:scale-95"
        >
          <Plus className="mr-2 h-5 w-5 stroke-[3]" />
          Neue Partie
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Neue Partie starten</DialogTitle>
          <DialogDescription>
            Gegner ist Stockfish — läuft lokal im Browser, kostet nichts.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1">
            <Label>Brett</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={boardStyle === "3d" ? "default" : "outline"}
                onClick={() => setBoardStyle("3d")}
              >
                <Box className="mr-2 h-4 w-4" />
                3D
              </Button>
              <Button
                type="button"
                variant={boardStyle === "2d" ? "default" : "outline"}
                onClick={() => setBoardStyle("2d")}
              >
                <Grid2x2 className="mr-2 h-4 w-4" />
                2D
              </Button>
            </div>
          </div>
          <div className="space-y-1">
            <Label>Deine Farbe</Label>
            <Select value={color} onValueChange={(v) => setColor(v as ColorChoice)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="white">Weiß</SelectItem>
                <SelectItem value="black">Schwarz</SelectItem>
                <SelectItem value="random">Zufall</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Spielstärke</Label>
            <Select value={strength} onValueChange={(v) => setStrength(v as Strength)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(STRENGTH_LABELS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Persönlichkeit (für KI-Kommentare)</Label>
            <Select value={personality} onValueChange={(v) => setPersonality(v as Personality)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PERSONALITY_LABELS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Sprache</Label>
            <Select value={language} onValueChange={(v) => setLanguage(v as Language)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="de">Deutsch</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-md border p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  KI-Kommentare nach jedem Zug
                </Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  Verbraucht KI-Credits. Standard: aus. Lässt sich im Spiel jederzeit umschalten.
                </p>
              </div>
              <Switch checked={aiComments} onCheckedChange={setAiComments} />
            </div>
            {aiComments && (
              <div className="mt-3 space-y-1">
                <Label>KI-Modell für Kommentare</Label>
                <Select value={model} onValueChange={(v) => setModel(v as ModelId)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MODEL_OPTIONS.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.label} — {m.hint}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleCreate} disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Partie starten
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
