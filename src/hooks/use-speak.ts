/**
 * Tiny browser-native TTS wrapper around SpeechSynthesis.
 * - Picks the best matching voice for the requested BCP47 lang (e.g. "de", "en").
 * - Strips Markdown / move notation so the speech sounds natural.
 * - Cancels any ongoing utterance before starting a new one ⇒ keine Überlagerung.
 * - Speaks each key (e.g. message id) only once per session.
 */
import { useCallback, useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { suggestVoice } from "@/lib/tts-voices";
import { speakWithElevenLabs } from "@/lib/tts-elevenlabs.server";

function stripForSpeech(input: string): string {
  return (
    input
      // Remove leading "**e4** — " style move prefix
      .replace(/^\s*\*\*[^*]+\*\*\s*[—-]\s*/u, "")
      // Markdown bold / italics / inline code
      .replace(/[*_`]+/g, "")
      // Links [text](url) → text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      // Audio markers for TTS: [lacht leise], [seufzt tief], etc.
      .replace(/\[[^\]]+\]/g, "")
      // Collapse whitespace
      .replace(/\s+/g, " ")
      .trim()
  );
}

export type SpeakOptions = {
  lang?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  /** Voice-Name-Präferenz (z.B. "Anna", "auto" oder eine konkrete voice.name). */
  voiceName?: string | null;
  /** ElevenLabs Voice-ID (z.B. "Adam", "Bella"). Wenn nicht gesetzt, wird Browser-TTS verwendet. */
  elevenLabsVoiceId?: string;
};

export function useSpeak() {
  const spokenRef = useRef<Set<string>>(new Set());
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const unlockedRef = useRef(false);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const serverSpeak = useServerFn(speakWithElevenLabs);

  // Warm up voices + entsperre SpeechSynthesis nach erster User-Geste.
  // Browser (v.a. Chrome im Preview-Iframe) blockieren `speak()` bis zur
  // ersten Interaktion. Bei der ersten Geste feuern wir eine stumme
  // Utterance, damit der Synth danach jederzeit reden darf.
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    voicesRef.current = synth.getVoices();
    const onChange = () => {
      voicesRef.current = synth.getVoices();
    };
    synth.addEventListener?.("voiceschanged", onChange);

    const unlock = () => {
      if (unlockedRef.current) return;
      unlockedRef.current = true;
      try {
        // Synchron innerhalb der User-Geste sprechen → entsperrt den Synth.
        try {
          synth.resume();
        } catch {
          /* ignore */
        }
        const u = new SpeechSynthesisUtterance(" ");
        u.volume = 0;
        u.lang = "de-DE";
        synth.speak(u);
      } catch {
        /* ignore */
      }
      // Listener nach erstem Erfolg entfernen.
      document.removeEventListener("pointerdown", unlock, true);
      document.removeEventListener("click", unlock, true);
      document.removeEventListener("keydown", unlock, true);
      document.removeEventListener("touchstart", unlock, true);
    };
    document.addEventListener("pointerdown", unlock, true);
    document.addEventListener("click", unlock, true);
    document.addEventListener("keydown", unlock, true);
    document.addEventListener("touchstart", unlock, true);

    return () => {
      synth.removeEventListener?.("voiceschanged", onChange);
      document.removeEventListener("pointerdown", unlock, true);
      document.removeEventListener("click", unlock, true);
      document.removeEventListener("keydown", unlock, true);
      document.removeEventListener("touchstart", unlock, true);
    };
  }, []);

  const pickVoice = useCallback(
    (lang: string, voiceName?: string | null): SpeechSynthesisVoice | null => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
      const voices = window.speechSynthesis.getVoices();
      if (!voices.length) return null;
      return suggestVoice(voices, lang, voiceName);
    },
    [],
  );

  /** Browser-native TTS fallback */
  const speakBrowser = useCallback(
    (cleaned: string, opts: SpeakOptions = {}) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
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
      const u = new SpeechSynthesisUtterance(cleaned);
      const lang = opts.lang ?? "de";
      u.lang = lang.includes("-") ? lang : `${lang}-${lang.toUpperCase()}`;
      u.rate = opts.rate ?? 1.05;
      u.pitch = opts.pitch ?? 1;
      u.volume = opts.volume ?? 1;
      const voice = pickVoice(lang, opts.voiceName);
      if (voice) {
        u.voice = voice;
      }
      const doSpeak = () => {
        try {
          synth.resume();
        } catch {
          /* ignore */
        }
        synth.speak(u);
      };
      if (!unlockedRef.current) {
        setTimeout(doSpeak, 250);
      } else {
        setTimeout(doSpeak, 40);
      }
    },
    [pickVoice],
  );

  /** Primary speak: tries ElevenLabs, falls back to browser TTS */
  const speak = useCallback(
    async (text: string, opts: SpeakOptions = {}) => {
      const cleaned = stripForSpeech(text);
      if (!cleaned) return;

      // Stop any currently playing audio
      if (currentAudioRef.current) {
        try {
          currentAudioRef.current.pause();
          currentAudioRef.current = null;
        } catch {
          /* ignore */
        }
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          /* ignore */
        }
      }

      // Try ElevenLabs only when a real ElevenLabs voice ID is passed
      // (must be a non-empty string that is NOT "auto" and does NOT look like a browser voice name)
      const elId = opts.elevenLabsVoiceId;
      const isValidElId = elId && elId !== "auto" && elId.length > 8 && !elId.includes("(");
      if (isValidElId) {
        try {
          const res = await serverSpeak({
            data: {
              text: cleaned,
              voiceId: elId,
            },
          });
          if (res.audioBase64 && !res.error) {
            const audio = new Audio(`data:audio/mpeg;base64,${res.audioBase64}`);
            currentAudioRef.current = audio;
            audio.play();
            return;
          }
          console.warn("[useSpeak] ElevenLabs fallback:", res.error);
        } catch (e) {
          console.warn("[useSpeak] ElevenLabs failed:", e);
        }
      }

      // Fallback to browser TTS
      speakBrowser(cleaned, opts);
    },
    [serverSpeak, speakBrowser],
  );

  const speakOnce = useCallback(
    (key: string, text: string, opts?: SpeakOptions) => {
      if (!key || spokenRef.current.has(key)) return;
      spokenRef.current.add(key);
      void speak(text, opts);
    },
    [speak],
  );

  const stop = useCallback(() => {
    if (currentAudioRef.current) {
      try {
        currentAudioRef.current.pause();
        currentAudioRef.current = null;
      } catch {
        /* ignore */
      }
    }
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
  }, []);

  return { speak, speakOnce, stop, pickVoice };
}
