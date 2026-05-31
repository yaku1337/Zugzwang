import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { DEFAULT_MODEL } from "./ai-models";
import {
  DEFAULT_TTS_LANGUAGE,
  DEFAULT_TTS_VOICE_ID,
  DEFAULT_TTS_PROVIDER,
  TTS_LANGUAGES,
  ELEVENLABS_VOICES,
} from "./tts-voices";

const TTS_LANGUAGE_CODES: string[] = TTS_LANGUAGES.map((l) => l.code);

const MODEL_IDS = [
  "google/gemini-3-flash-preview",
  "google/gemini-2.5-flash",
  "google/gemini-2.5-pro",
  "openai/gpt-5-mini",
  "openai/gpt-5",
] as const;

const settingsSchema = z.object({
  player_color: z.enum(["white", "black", "random"]).default("white"),
  opponent_mode: z.enum(["llm", "engine"]).default("llm"),
  strength: z.enum(["beginner", "club", "strong"]).default("club"),
  personality: z.enum(["coach", "buddy", "grandmaster", "sarcastic"]).default("coach"),
  language: z.enum(["de", "en"]).default("de"),
  board_style: z.enum(["2d", "3d"]).default("3d"),
  model: z.enum(MODEL_IDS).default(DEFAULT_MODEL),
  tts_enabled: z.boolean().default(true),
  tts_provider: z.enum(["browser", "elevenlabs"]).default(DEFAULT_TTS_PROVIDER),
  tts_voice_id: z.string().default(DEFAULT_TTS_VOICE_ID),
  tts_elevenlabs_voice_id: z.string().default(ELEVENLABS_VOICES[0].id),
  tts_language: z
    .string()
    .refine((v) => TTS_LANGUAGE_CODES.includes(v), "Unbekannte Sprache")
    .default(DEFAULT_TTS_LANGUAGE),
});

export type UserGameSettings = z.infer<typeof settingsSchema>;

const DEFAULTS: UserGameSettings = {
  player_color: "white",
  opponent_mode: "llm",
  strength: "club",
  personality: "coach",
  language: "de",
  board_style: "3d",
  model: DEFAULT_MODEL,
  tts_enabled: true,
  tts_provider: DEFAULT_TTS_PROVIDER,
  tts_voice_id: DEFAULT_TTS_VOICE_ID,
  tts_elevenlabs_voice_id: ELEVENLABS_VOICES[0].id,
  tts_language: DEFAULT_TTS_LANGUAGE,
};

export const getMySettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<UserGameSettings> => {
    const { data, error } = await context.supabase
      .from("profiles")
      .select("default_settings")
      .eq("id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const parsed = settingsSchema.safeParse(data?.default_settings ?? {});
    return parsed.success ? parsed.data : DEFAULTS;
  });

export const saveMySettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => settingsSchema.parse(input))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update({ default_settings: data })
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateBoardStyle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ board_style: z.enum(["2d", "3d"]) }).parse(input))
  .handler(async ({ context, data }) => {
    const { data: row } = await context.supabase
      .from("profiles")
      .select("default_settings")
      .eq("id", context.userId)
      .maybeSingle();
    const current = settingsSchema.safeParse(row?.default_settings ?? {});
    const next: UserGameSettings = {
      ...(current.success ? current.data : DEFAULTS),
      board_style: data.board_style,
    };
    const { error } = await context.supabase
      .from("profiles")
      .update({ default_settings: next })
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
