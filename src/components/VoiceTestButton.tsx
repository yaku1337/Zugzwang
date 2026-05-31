import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useVoices } from "@/hooks/use-voices";
import { useSpeak } from "@/hooks/use-speak";
import { Volume2, Loader2, Check, AlertTriangle, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

type Status = "idle" | "speaking" | "ok" | "error" | "no-voice" | "blocked";

const SAMPLE_DE = "Sprachtest. Die Sprachausgabe funktioniert auf Deutsch.";

export type VoiceTestButtonProps = {
  /** Browser-Voice-Name (für Browser-TTS). */
  voiceName?: string | null;
  /** ElevenLabs Voice-ID (für ElevenLabs-TTS). */
  elevenLabsVoiceId?: string | null;
  size?: "sm" | "default";
  className?: string;
};

/**
 * Test-Button für Sprachausgabe.
 * Unterstützt sowohl Browser-TTS als auch ElevenLabs (via useSpeak).
 */
export function VoiceTestButton({
  voiceName,
  elevenLabsVoiceId,
  size = "sm",
  className,
}: VoiceTestButtonProps) {
  const { hasGerman, suggestedGerman } = useVoices();
  const { speak } = useSpeak();
  const [status, setStatus] = useState<Status>("idle");
  const [detail, setDetail] = useState<string>("");
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      try {
        window.speechSynthesis?.cancel();
      } catch {
        /* ignore */
      }
    },
    [],
  );

  const handleClick = useCallback(() => {
    // ElevenLabs test
    if (elevenLabsVoiceId) {
      setStatus("speaking");
      setDetail(`ElevenLabs: ${elevenLabsVoiceId.slice(0, 8)}…`);
      void speak(SAMPLE_DE, {
        lang: "de",
        elevenLabsVoiceId,
      }).then(() => {
        setStatus("ok");
        setDetail("ElevenLabs OK");
      });
      return;
    }

    // Browser TTS test
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setStatus("error");
      setDetail("SpeechSynthesis nicht verfügbar");
      return;
    }
    const synth = window.speechSynthesis;
    try {
      synth.cancel();
    } catch {
      /* ignore */
    }
    try {
      synth.resume();
    } catch {
      /* ignore */
    }

    if (!hasGerman) {
      setStatus("no-voice");
      setDetail("Keine deutsche Stimme installiert");
      return;
    }

    const u = new SpeechSynthesisUtterance(SAMPLE_DE);
    u.lang = "de-DE";
    u.rate = 1.05;
    u.volume = 1;

    const preferred =
      (voiceName && voiceName !== "auto"
        ? synth.getVoices().find((v) => v.name === voiceName)
        : null) ??
      suggestedGerman ??
      null;
    if (preferred && preferred.lang.toLowerCase().startsWith("de")) {
      u.voice = preferred;
      setDetail(preferred.name);
    } else {
      setDetail("Browser-Default (de-DE)");
    }

    setStatus("speaking");

    let started = false;
    u.onstart = () => {
      started = true;
    };
    u.onend = () => setStatus("ok");
    u.onerror = (e) => {
      setStatus("error");
      setDetail(e.error ?? "Unbekannter Fehler");
    };

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      if (!started) {
        setStatus("blocked");
        setDetail("Browser blockiert — bitte erneut klicken");
      }
    }, 600);

    try {
      synth.speak(u);
    } catch (e) {
      setStatus("error");
      setDetail(e instanceof Error ? e.message : String(e));
    }
  }, [elevenLabsVoiceId, voiceName, hasGerman, suggestedGerman, speak]);

  const Icon =
    status === "speaking"
      ? Loader2
      : status === "ok"
        ? Check
        : status === "no-voice"
          ? VolumeX
          : status === "error" || status === "blocked"
            ? AlertTriangle
            : Volume2;

  const label =
    status === "speaking"
      ? "Spreche…"
      : status === "ok"
        ? "Sprachausgabe OK"
        : status === "no-voice"
          ? "Keine de-Stimme"
          : status === "blocked"
            ? "Nochmal klicken"
            : status === "error"
              ? "Fehler"
              : "Sprachtest";

  const tone =
    status === "ok"
      ? "text-emerald-300 border-emerald-500/40"
      : status === "no-voice" || status === "blocked" || status === "error"
        ? "text-amber-200 border-amber-500/40"
        : "";

  return (
    <div className={cn("flex flex-col items-start gap-1", className)}>
      <Button
        type="button"
        variant="outline"
        size={size}
        onClick={handleClick}
        className={cn("text-xs gap-1.5", tone)}
      >
        <Icon className={cn("h-3.5 w-3.5", status === "speaking" && "animate-spin")} />
        {label}
      </Button>
      {detail && <span className="text-[10px] text-muted-foreground leading-tight">{detail}</span>}
    </div>
  );
}
