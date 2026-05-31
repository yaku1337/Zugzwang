// Browser-native SpeechSynthesis Voice-Katalog.
// Keine ElevenLabs-IDs mehr — wir nutzen direkt die vom Betriebssystem
// bereitgestellten Stimmen (Windows, macOS, Linux, Android, iOS).

export type TtsLanguage = {
  code: string;
  label: string;
  sample: string;
};

export type VoicePreset = {
  langCode: string;
  /** Bevorzugte Voice-Namen (Substrings) in Prioritäts-Reihenfolge. */
  preferredNames: string[];
};

export const TTS_LANGUAGES: readonly TtsLanguage[] = [
  { code: "de", label: "Deutsch", sample: "Ein interessanter Zug – mal sehen, wie es weitergeht." },
  { code: "en", label: "English", sample: "An interesting move — let's see how this plays out." },
  { code: "fr", label: "Français", sample: "Un coup intéressant — voyons la suite." },
  { code: "es", label: "Español", sample: "Un movimiento interesante, veamos qué sigue." },
  { code: "it", label: "Italiano", sample: "Una mossa interessante, vediamo come va avanti." },
  {
    code: "pt",
    label: "Português",
    sample: "Uma jogada interessante — vamos ver o que vem a seguir.",
  },
] as const;

/** Voice-Namen-Muster, die wir für die jeweilige Sprache bevorzugen. */
export const VOICE_PRESETS: readonly VoicePreset[] = [
  {
    langCode: "de",
    preferredNames: [
      "Anna",
      "Helena",
      "Marlene",
      "Vicki",
      "Yannick",
      "German",
      "Deutsch",
      "de-DE",
      "de_DE",
      "Hans",
      "Stefan",
    ],
  },
  {
    langCode: "en",
    preferredNames: [
      "Samantha",
      "Karen",
      "Daniel",
      "Alex",
      "Fred",
      "English",
      "en-US",
      "en_GB",
      "en-AU",
      "Google US English",
    ],
  },
  {
    langCode: "fr",
    preferredNames: ["Audrey", "Thomas", "French", "fr-FR", "fr_FR"],
  },
  {
    langCode: "es",
    preferredNames: ["Monica", "Diego", "Spanish", "es-ES", "es_ES", "es-MX"],
  },
  {
    langCode: "it",
    preferredNames: ["Alice", "Italian", "it-IT", "it_IT"],
  },
  {
    langCode: "pt",
    preferredNames: ["Catarina", "Portuguese", "pt-PT", "pt_BR", "pt-BR"],
  },
] as const;

export const DEFAULT_TTS_LANGUAGE = "de";
export const DEFAULT_TTS_VOICE_ID = "auto"; // "auto" = automatisch vorschlagen

/** ElevenLabs Voice-Optionen (id → Anzeigename + Sprachen). */
export const ELEVENLABS_VOICES = [
  { id: "N2lVS1w4FZc8pGTyXg7E", name: "Matthias (DE, männlich)", langs: ["de"] },
  { id: "jsCqWAovK2LkecY7zXl4", name: "Freya (DE, weiblich)", langs: ["de"] },
  { id: "XB0fDUnXU5powFXDhCwa", name: "Charlotte (DE/EN, weiblich)", langs: ["de", "en"] },
  { id: "onwK4PT9ldMxsTGYmkZb", name: "Hans (DE/EN, männlich)", langs: ["de", "en"] },
  { id: "21m00Tcm4TlvDq8ikWAM", name: "Rachel (EN, weiblich)", langs: ["en"] },
  { id: "AZnzlk1XvdvUeBnXmlrd", name: "Domi (EN, weiblich)", langs: ["en"] },
  { id: "TX3AE3VoEqVqwqlAKzJ1", name: "Dorothy (EN, weiblich)", langs: ["en"] },
  { id: "ThT5KcBeYPX3keUQqHPh", name: "Gigi (EN, weiblich)", langs: ["en"] },
  { id: "IKne3meq5aSn8XLanUdK", name: "Joseph (EN, männlich)", langs: ["en"] },
  {
    id: "bVMeCtTHGnyepyhO0amY",
    name: "Matilde (ES/FR/IT, weiblich)",
    langs: ["es", "fr", "it", "pt"],
  },
] as const;

export type TtsProvider = "browser" | "elevenlabs";
export const DEFAULT_TTS_PROVIDER: TtsProvider = "browser";

export const TTS_LANGUAGE_CODES = TTS_LANGUAGES.map((l) => l.code);

export function getLanguageByCode(code: string | undefined | null): TtsLanguage {
  return TTS_LANGUAGES.find((l) => l.code === code) ?? TTS_LANGUAGES[0];
}

/** Sucht in einer Voice-Liste die beste Stimme für die gewünschte Sprache. */
export function suggestVoice(
  voices: SpeechSynthesisVoice[],
  langCode: string,
  preferredName?: string | null,
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const target = langCode.toLowerCase();

  // 1. Exakter Name-Match (wenn Nutzer eine bestimmte Stimme gewählt hat)
  if (preferredName && preferredName !== "auto") {
    const exact = voices.find((v) => v.name.toLowerCase() === preferredName.toLowerCase());
    if (exact) return exact;
    const partial = voices.find((v) => v.name.toLowerCase().includes(preferredName.toLowerCase()));
    if (partial) return partial;
  }

  // 2. Bevorzugte Namen für diese Sprache
  const preset = VOICE_PRESETS.find((p) => p.langCode === target);
  if (preset) {
    for (const name of preset.preferredNames) {
      const match = voices.find((v) => v.name.toLowerCase().includes(name.toLowerCase()));
      if (match) return match;
    }
  }

  // 3. Exakte Sprach-Code-Übereinstimmung
  const exactLang = voices.find((v) => v.lang.toLowerCase() === target);
  if (exactLang) return exactLang;

  // 4. Prefix-Match (z.B. "de-DE" passt auf "de")
  const prefixLang = voices.find((v) => v.lang.toLowerCase().startsWith(target));
  if (prefixLang) return prefixLang;

  // 5. Default-Stimme
  const def = voices.find((v) => v.default);
  if (def) return def;

  // 6. Irgendeine Stimme
  return voices[0] ?? null;
}

/** Prüft, ob überhaupt eine Stimme für die gewünschte Sprache verfügbar ist. */
export function hasVoiceForLang(voices: SpeechSynthesisVoice[], langCode: string): boolean {
  const target = langCode.toLowerCase();
  return voices.some(
    (v) => v.lang.toLowerCase() === target || v.lang.toLowerCase().startsWith(target),
  );
}

/** Gruppiert verfügbare Stimmen nach Sprach-Code für den Selector. */
export function groupVoicesByLang(
  voices: SpeechSynthesisVoice[],
): Map<string, SpeechSynthesisVoice[]> {
  const map = new Map<string, SpeechSynthesisVoice[]>();
  for (const v of voices) {
    const code = v.lang.split("-")[0].toLowerCase();
    const arr = map.get(code) ?? [];
    arr.push(v);
    map.set(code, arr);
  }
  // Sortiere innerhalb jeder Gruppe: Defaults zuerst, dann alphabetisch
  for (const [code, arr] of map) {
    arr.sort((a, b) => {
      if (a.default && !b.default) return -1;
      if (!a.default && b.default) return 1;
      return a.name.localeCompare(b.name);
    });
    map.set(code, arr);
  }
  return map;
}
