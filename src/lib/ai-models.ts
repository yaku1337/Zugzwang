export type ModelId =
  | "google/gemini-3-flash-preview"
  | "google/gemini-2.5-flash"
  | "google/gemini-2.5-pro"
  | "openai/gpt-5-mini"
  | "openai/gpt-5";

export const MODEL_OPTIONS: { id: ModelId; label: string; hint: string }[] = [
  {
    id: "google/gemini-3-flash-preview",
    label: "Gemini 3 Flash (Preview)",
    hint: "Standard — schnell & ausgewogen",
  },
  { id: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash", hint: "Schnell, günstig" },
  { id: "google/gemini-2.5-pro", label: "Gemini 2.5 Pro", hint: "Stärker im Reasoning" },
  { id: "openai/gpt-5-mini", label: "GPT-5 Mini", hint: "OpenAI, ausgewogen" },
  { id: "openai/gpt-5", label: "GPT-5", hint: "OpenAI, höchste Qualität" },
];

export const DEFAULT_MODEL: ModelId = "google/gemini-3-flash-preview";

export function isModelId(v: unknown): v is ModelId {
  return typeof v === "string" && MODEL_OPTIONS.some((m) => m.id === v);
}
