import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { transcribeAudio } from "@/lib/whisper.server";

type VoiceState = "idle" | "recording" | "processing";

export type VoiceResult = {
  text: string | null;
  error: string | null;
};

export type AudioDevice = {
  deviceId: string;
  label: string;
};

/**
 * React hook for microphone recording + Whisper STT.
 *
 * Toggle mode: click once to start recording, click again to stop & transcribe.
 *
 * Usage:
 *   const { state, toggle, lastResult, error, devices, selectedDeviceId, setSelectedDeviceId, refreshDevices } = useVoice();
 */
export function useVoice() {
  const [state, setState] = useState<VoiceState>("idle");
  const [lastResult, setLastResult] = useState<VoiceResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<AudioDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const serverTranscribe = useServerFn(transcribeAudio);

  // Enumerate available audio input devices
  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      setError("Browser unterstützt keine Geräte-Enumeration");
      return;
    }
    try {
      // First request permission so labels are populated
      await navigator.mediaDevices.getUserMedia({ audio: true });
      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = allDevices
        .filter((d) => d.kind === "audioinput" && d.deviceId !== "default")
        .map((d) => ({
          deviceId: d.deviceId,
          label: d.label || `Mikrofon ${d.deviceId.slice(0, 8)}`,
        }));
      setDevices(audioInputs);
      if (audioInputs.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(audioInputs[0].deviceId);
      }
      if (audioInputs.length === 0) {
        setError("Kein Mikrofon erkannt. Prüfe Windows-Sound-Einstellungen.");
      } else {
        setError(null);
      }
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : "Unbekannter Fehler";
      if (errMsg.includes("NotAllowedError") || errMsg.includes("Permission denied")) {
        setError(
          "Mikrofon-Zugriff verweigert. Klicke das Schloss-Symbol in der Adresszeile und erlaube Audio.",
        );
      } else if (errMsg.includes("NotFoundError") || errMsg.includes("DevicesNotFoundError")) {
        setError("Kein Mikrofon am System erkannt. Bitte ein Mikrofon anschließen.");
      } else {
        setError(`Mikrofon-Fehler: ${errMsg}`);
      }
    }
  }, [selectedDeviceId]);

  // Auto-refresh device list once on mount
  useEffect(() => {
    void refreshDevices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopRecording = useCallback(
    async (recorder: MediaRecorder) => {
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });

      // Stop all tracks to release the mic immediately
      recorder.stream.getTracks().forEach((t) => t.stop());

      if (blob.size === 0) {
        setError("Kein Audio aufgenommen");
        setState("idle");
        mediaRecorderRef.current = null;
        return;
      }

      setState("processing");

      try {
        const arrayBuffer = await blob.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);
        let binary = "";
        for (let i = 0; i < bytes.length; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64 = btoa(binary);

        const res = await serverTranscribe({
          data: { audioBase64: base64, language: "de" },
        });

        if (res.error) {
          setError(res.error);
          setLastResult({ text: null, error: res.error });
        } else {
          setLastResult({ text: res.text, error: null });
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Transkription fehlgeschlagen";
        setError(msg);
        setLastResult({ text: null, error: msg });
      } finally {
        setState("idle");
        mediaRecorderRef.current = null;
      }
    },
    [serverTranscribe],
  );

  const toggle = useCallback(async () => {
    // --- STOP ---
    if (state === "recording") {
      const recorder = mediaRecorderRef.current;
      if (recorder) {
        recorder.stop();
      }
      return;
    }

    // --- START ---
    if (state !== "idle") return;
    setError(null);
    setLastResult(null);

    try {
      // getUserMedia requires HTTPS (except localhost)
      const isSecure =
        window.location.protocol === "https:" ||
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1";
      if (!isSecure) {
        setError("Mikrofon erfordert HTTPS oder localhost");
        console.warn("[useVoice] getUserMedia blocked: not HTTPS or localhost");
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Browser unterstützt kein Mikrofon");
        console.warn("[useVoice] getUserMedia not available");
        return;
      }

      const constraints: MediaStreamConstraints = {
        audio: {
          ...(selectedDeviceId ? { deviceId: { exact: selectedDeviceId } } : {}),
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      // Set onstop BEFORE starting so it always fires
      recorder.onstop = () => {
        void stopRecording(recorder);
      };

      recorder.start();
      setState("recording");
    } catch (e) {
      let msg = e instanceof Error ? e.message : "Mikrofon-Zugriff verweigert";
      // Translate common browser errors to German
      if (msg.includes("Requested device not found") || msg.includes("DevicesNotFoundError")) {
        msg =
          "Kein Mikrofon gefunden. Bitte Mikrofon anschließen oder Zugriff in den Browsereinstellungen erlauben.";
      } else if (msg.includes("Permission denied") || msg.includes("NotAllowedError")) {
        msg = "Mikrofon-Zugriff verweigert. Bitte in den Browsereinstellungen erlauben.";
      } else if (msg.includes("NotReadableError") || msg.includes("Could not start")) {
        msg = "Mikrofon wird bereits von einer anderen App verwendet.";
      }
      console.error("[useVoice] Start failed:", msg);
      setError(msg);
    }
  }, [state, stopRecording, selectedDeviceId]);

  return {
    state,
    toggle,
    lastResult,
    error,
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    refreshDevices,
  };
}
