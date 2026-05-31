import { useEffect, useState, useCallback } from "react";
import { suggestVoice, hasVoiceForLang, groupVoicesByLang } from "@/lib/tts-voices";

export type VoiceInfo = {
  voices: SpeechSynthesisVoice[];
  grouped: Map<string, SpeechSynthesisVoice[]>;
  hasGerman: boolean;
  suggestedGerman: SpeechSynthesisVoice | null;
  loading: boolean;
};

export function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setVoices([]);
      setLoading(false);
      return;
    }
    const list = window.speechSynthesis.getVoices();
    setVoices(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const onChange = () => refresh();
    synth.addEventListener?.("voiceschanged", onChange);
    // Manche Browser brauchen einen "Kickstart"
    if (synth.getVoices().length === 0) {
      const id = setTimeout(refresh, 500);
      return () => {
        clearTimeout(id);
        synth.removeEventListener?.("voiceschanged", onChange);
      };
    }
    return () => synth.removeEventListener?.("voiceschanged", onChange);
  }, [refresh]);

  const grouped = groupVoicesByLang(voices);
  const hasGerman = hasVoiceForLang(voices, "de");
  const suggestedGerman = suggestVoice(voices, "de");

  return {
    voices,
    grouped,
    hasGerman,
    suggestedGerman,
    loading,
    refresh,
  };
}
