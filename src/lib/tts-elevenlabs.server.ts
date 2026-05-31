import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const DEFAULT_VOICE_ID = process.env.ELEVENLABS_VOICE_ID ?? "Adam";

export const speakWithElevenLabs = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        text: z.string().min(1).max(2000),
        voiceId: z.string().optional(),
        modelId: z.string().optional(),
        stability: z.number().min(0).max(1).optional(),
        similarityBoost: z.number().min(0).max(1).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    if (!ELEVENLABS_API_KEY) {
      return { audioBase64: null as string | null, error: "ELEVENLABS_API_KEY nicht konfiguriert" };
    }

    const voiceId = data.voiceId ?? DEFAULT_VOICE_ID;
    const modelId = data.modelId ?? "eleven_multilingual_v2";

    try {
      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: "POST",
        headers: {
          "xi-api-key": ELEVENLABS_API_KEY,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: data.text,
          model_id: modelId,
          voice_settings: {
            stability: data.stability ?? 0.4,
            similarity_boost: data.similarityBoost ?? 0.8,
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
  });
