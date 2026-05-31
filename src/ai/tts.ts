/**
 * ElevenLabs TTS server logic.
 * No React dependencies — pure Node.js fetch + Buffer.
 */

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const DEFAULT_VOICE_ID = process.env.ELEVENLABS_VOICE_ID ?? "Adam";

export type TtsOptions = {
  text: string;
  voiceId?: string; // e.g. "Adam", "Bella"
  modelId?: string; // default: "eleven_multilingual_v2"
  stability?: number; // 0..1, default 0.4
  similarityBoost?: number; // 0..1, default 0.8
};

export type TtsResult = {
  audioBase64: string | null;
  error: string | null;
};

/**
 * Converts text to speech via ElevenLabs API.
 * Returns Base64-encoded MP3 audio or an error object.
 */
export async function speakWithElevenLabs(opts: TtsOptions): Promise<TtsResult> {
  if (!ELEVENLABS_API_KEY) {
    return { audioBase64: null, error: "ELEVENLABS_API_KEY nicht konfiguriert" };
  }

  const voiceId = opts.voiceId ?? DEFAULT_VOICE_ID;
  const modelId = opts.modelId ?? "eleven_multilingual_v2";

  try {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: "POST",
      headers: {
        "xi-api-key": ELEVENLABS_API_KEY,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text: opts.text,
        model_id: modelId,
        voice_settings: {
          stability: opts.stability ?? 0.4,
          similarity_boost: opts.similarityBoost ?? 0.8,
        },
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.error("[ElevenLabs] Fehler:", res.status, errBody);
      return { audioBase64: null, error: `ElevenLabs HTTP ${res.status}` };
    }

    const arrayBuffer = await res.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    return { audioBase64: base64, error: null };
  } catch (e) {
    console.error("[ElevenLabs] Exception:", e);
    return {
      audioBase64: null,
      error: e instanceof Error ? e.message : "ElevenLabs-Fehler",
    };
  }
}
