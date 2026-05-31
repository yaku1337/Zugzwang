import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

/**
 * Transcribes audio (WebM/MP3 Base64) to text using OpenAI Whisper API.
 * Returns the transcript or an error.
 */
export const transcribeAudio = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        audioBase64: z.string(),
        language: z.string().optional(), // e.g. "de", "en"
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    if (!OPENAI_API_KEY) {
      return { text: null as string | null, error: "OPENAI_API_KEY nicht konfiguriert" };
    }

    try {
      const audioBuffer = Buffer.from(data.audioBase64, "base64");
      const blob = new Blob([audioBuffer], { type: "audio/webm" });

      const formData = new FormData();
      formData.append("file", blob, "recording.webm");
      formData.append("model", "whisper-1");
      if (data.language) {
        formData.append("language", data.language);
      }

      const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
        },
        body: formData,
      });

      if (!res.ok) {
        const errBody = await res.text();
        console.error("[Whisper] Fehler:", res.status, errBody);
        return { text: null, error: `Whisper HTTP ${res.status}` };
      }

      const json = (await res.json()) as { text?: string };
      return { text: json.text ?? null, error: null };
    } catch (e) {
      console.error("[Whisper] Exception:", e);
      return {
        text: null,
        error: e instanceof Error ? e.message : "Whisper-Fehler",
      };
    }
  });
