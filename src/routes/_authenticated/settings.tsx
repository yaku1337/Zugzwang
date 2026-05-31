import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { getMySettings, saveMySettings, type UserGameSettings } from "@/lib/settings.functions";
import {
  PERSONALITY_LABELS,
  STRENGTH_LABELS,
  type Personality,
  type Strength,
  type Language,
} from "@/lib/chess-prompts";
import { MODEL_OPTIONS, DEFAULT_MODEL, type ModelId } from "@/lib/ai-models";
import { TTS_LANGUAGES, getLanguageByCode, ELEVENLABS_VOICES } from "@/lib/tts-voices";
import { useVoices } from "@/hooks/use-voices";
import { useSpeak } from "@/hooks/use-speak";
import { toast } from "sonner";
import { Loader2, Save, Box, Grid2x2, Volume2, AlertTriangle, RotateCcw } from "lucide-react";
import { VoiceTestButton } from "@/components/VoiceTestButton";
import { VoiceSetupHelp } from "@/components/VoiceSetupHelp";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Einstellungen · Zugzwang" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const fetchSettings = useServerFn(getMySettings);
  const persistSettings = useServerFn(saveMySettings);
  const qc = useQueryClient();
  const router = useRouter();
  const { voices, grouped, hasGerman, suggestedGerman, loading: voicesLoading } = useVoices();
  const { speak } = useSpeak();

  const { data, isLoading } = useQuery({
    queryKey: ["my-settings"],
    queryFn: () => fetchSettings(),
    staleTime: 5 * 60_000,
  });

  const [form, setForm] = useState<UserGameSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  function update<K extends keyof UserGameSettings>(key: K, value: UserGameSettings[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f));
  }

  async function handleSave() {
    if (!form) return;
    setSaving(true);
    try {
      await persistSettings({ data: form });
      qc.setQueryData(["my-settings"], form);
      toast.success("Einstellungen gespeichert");
      router.invalidate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  }

  const handleTestVoice = useCallback(() => {
    if (!form) return;
    const sample = getLanguageByCode(form.tts_language).sample;
    speak(sample, {
      lang: form.tts_language,
      voiceName: form.tts_voice_id,
    });
  }, [form, speak]);

  if (isLoading || !form) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Lade Einstellungen…
      </div>
    );
  }

  // Baue die Select-Optionen: zuerst "Auto", dann gruppiert nach Sprache
  const voiceOptions: { label: string; value: string; group?: string }[] = [
    {
      label: suggestedGerman
        ? `Automatisch — ${suggestedGerman.name}`
        : "Automatisch (Deutsch empfohlen)",
      value: "auto",
      group: "Intelligent",
    },
  ];

  for (const [langCode, langVoices] of grouped) {
    const langLabel =
      TTS_LANGUAGES.find((l) => l.code === langCode)?.label ?? langCode.toUpperCase();
    for (const v of langVoices) {
      voiceOptions.push({
        label: v.name,
        value: v.name,
        group: langLabel,
      });
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Einstellungen</h1>
        <p className="text-sm text-muted-foreground">
          Diese Werte werden bei jeder neuen Partie vorausgewählt.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>KI &amp; Spielstil</CardTitle>
          <CardDescription>Modell, Stärke und Persönlichkeit der KI.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label>KI-Modell</Label>
            <Select
              value={form.model ?? DEFAULT_MODEL}
              onValueChange={(v) => update("model", v as ModelId)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODEL_OPTIONS.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    <span className="font-medium">{m.label}</span>
                    <span className="text-muted-foreground"> — {m.hint}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Schnellere Modelle antworten zügiger, stärkere spielen präziser.
            </p>
          </div>

          <div className="space-y-1">
            <Label>Schwierigkeitsgrad</Label>
            <Select value={form.strength} onValueChange={(v) => update("strength", v as Strength)}>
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
            <Label>Spielstil / Persönlichkeit</Label>
            <Select
              value={form.personality}
              onValueChange={(v) => update("personality", v as Personality)}
            >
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
            <Label>Gegner-Modus</Label>
            <Select
              value={form.opponent_mode}
              onValueChange={(v) => update("opponent_mode", v as "llm" | "engine")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="llm">LLM zieht selbst (eigenwillig)</SelectItem>
                <SelectItem value="engine">Engine zieht, LLM kommentiert (stärker)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Brett &amp; Sprache</CardTitle>
          <CardDescription>Optische Voreinstellungen.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label>Brettansicht</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={form.board_style === "3d" ? "default" : "outline"}
                onClick={() => update("board_style", "3d")}
              >
                <Box className="mr-2 h-4 w-4" />
                3D
              </Button>
              <Button
                type="button"
                variant={form.board_style === "2d" ? "default" : "outline"}
                onClick={() => update("board_style", "2d")}
              >
                <Grid2x2 className="mr-2 h-4 w-4" />
                2D
              </Button>
            </div>
          </div>

          <div className="space-y-1">
            <Label>Deine Farbe</Label>
            <Select
              value={form.player_color}
              onValueChange={(v) => update("player_color", v as "white" | "black" | "random")}
            >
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
            <Label>Sprache</Label>
            <Select value={form.language} onValueChange={(v) => update("language", v as Language)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="de">Deutsch</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Volume2 className="h-4 w-4" /> Sprachausgabe
          </CardTitle>
          <CardDescription>
            Stimme und Sprache für die TTS-Wiedergabe der KI-Antworten.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Sprachausgabe aktivieren</Label>
              <p className="text-xs text-muted-foreground">
                KI-Nachrichten werden automatisch vorgelesen.
              </p>
            </div>
            <Switch checked={form.tts_enabled} onCheckedChange={(v) => update("tts_enabled", v)} />
          </div>

          <div className="space-y-1">
            <Label>Stimmen-Anbieter</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={form.tts_provider === "browser" ? "default" : "outline"}
                onClick={() => update("tts_provider", "browser")}
                disabled={!form.tts_enabled}
              >
                Browser (kostenlos)
              </Button>
              <Button
                type="button"
                variant={form.tts_provider === "elevenlabs" ? "default" : "outline"}
                onClick={() => update("tts_provider", "elevenlabs")}
                disabled={!form.tts_enabled}
              >
                ElevenLabs (API-Key nötig)
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Browser nutzt die Stimmen deines Betriebssystems. ElevenLabs braucht einen API-Key und
              klingt natürlicher.
            </p>
          </div>

          {form.tts_provider === "browser" && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label>Browser-Stimme</Label>
                {voicesLoading && (
                  <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <RotateCcw className="h-3 w-3 animate-spin" />
                    Stimmen laden…
                  </span>
                )}
              </div>

              {!hasGerman && !voicesLoading && <VoiceSetupHelp />}

              <Select
                value={form.tts_voice_id}
                onValueChange={(v) => update("tts_voice_id", v)}
                disabled={!form.tts_enabled}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {voiceOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.group && opt.group !== "Intelligent" && (
                        <span className="mr-1.5 inline-block rounded bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">
                          {opt.group}
                        </span>
                      )}
                      <span className={opt.value === "auto" ? "font-medium text-primary" : ""}>
                        {opt.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="flex items-center gap-2 pt-1">
                <VoiceTestButton voiceName={form.tts_voice_id} />

                <p className="text-xs text-muted-foreground">
                  {form.tts_voice_id === "auto" && suggestedGerman
                    ? `Auto-Vorschlag: ${suggestedGerman.name}`
                    : form.tts_voice_id === "auto"
                      ? "Auto-Vorschlag: Systemsprache"
                      : `Gewählt: ${form.tts_voice_id}`}
                </p>
              </div>
            </div>
          )}

          {form.tts_provider === "elevenlabs" && (
            <div className="space-y-1">
              <Label>ElevenLabs-Stimme</Label>
              <Select
                value={form.tts_elevenlabs_voice_id}
                onValueChange={(v) => update("tts_elevenlabs_voice_id", v)}
                disabled={!form.tts_enabled}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {ELEVENLABS_VOICES.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      <span className="mr-1.5 inline-block rounded bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">
                        {(v.langs as unknown as string[]).includes("de")
                          ? "DE"
                          : v.langs[0].toUpperCase()}
                      </span>
                      {v.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex items-center gap-2 pt-1">
                <VoiceTestButton elevenLabsVoiceId={form.tts_elevenlabs_voice_id} />
                <p className="text-xs text-muted-foreground">
                  Deutsche Stimmen: Matthias, Freya, Charlotte, Hans
                </p>
              </div>
            </div>
          )}

          <div className="space-y-1">
            <Label>Ausgabesprache</Label>
            <Select
              value={form.tts_language}
              onValueChange={(v) => update("tts_language", v)}
              disabled={!form.tts_enabled}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TTS_LANGUAGES.map((l) => (
                  <SelectItem key={l.code} value={l.code}>
                    {l.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Beispiel: „{getLanguageByCode(form.tts_language).sample}"
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          Speichern
        </Button>
      </div>
    </div>
  );
}
