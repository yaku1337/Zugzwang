import { useRef, useState, useCallback } from "react";
import { Mic, Loader2, CheckCircle, XCircle } from "lucide-react";

export function MicTestButton() {
  const [status, setStatus] = useState<"idle" | "testing" | "success" | "error">("idle");
  const [level, setLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const stopRef = useRef<(() => void) | null>(null);

  const testMic = useCallback(async () => {
    if (status === "testing") return;
    setStatus("testing");
    setLevel(0);
    setErrorMsg("");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Audio-Analyse für Live-Level
      const audioCtx = new (
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      )();
      const analyser = audioCtx.createAnalyser();
      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);
      analyser.fftSize = 256;
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      let rafId = 0;
      const updateLevel = () => {
        analyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        setLevel(Math.min(avg / 128, 1)); // Normalisiere auf 0-1
        rafId = requestAnimationFrame(updateLevel);
      };
      rafId = requestAnimationFrame(updateLevel);

      // Stop nach 3 Sekunden
      const timeout = setTimeout(() => {
        cancelAnimationFrame(rafId);
        stream.getTracks().forEach((t) => t.stop());
        audioCtx.close();
        setStatus("success");
        setLevel(0);
      }, 3000);

      stopRef.current = () => {
        clearTimeout(timeout);
        cancelAnimationFrame(rafId);
        stream.getTracks().forEach((t) => t.stop());
        audioCtx.close();
      };
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      setStatus("error");
      setErrorMsg(err.message);
      console.error("[MicTest]", err);
    }
  }, [status]);

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={testMic}
        disabled={status === "testing"}
        className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
          status === "success"
            ? "border-green-500/40 bg-green-500/20 text-green-200"
            : status === "error"
              ? "border-red-500/40 bg-red-500/20 text-red-200"
              : "border-amber-500/40 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
        }`}
      >
        {status === "testing" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : status === "success" ? (
          <CheckCircle className="h-3.5 w-3.5 text-green-400" />
        ) : status === "error" ? (
          <XCircle className="h-3.5 w-3.5 text-red-400" />
        ) : (
          <Mic className="h-3.5 w-3.5" />
        )}
        {status === "testing"
          ? "Teste Mikrofon..."
          : status === "success"
            ? "Mikrofon OK!"
            : status === "error"
              ? "Fehlgeschlagen"
              : "Mikrofon testen"}
      </button>

      {/* Live-Level-Anzeige */}
      {status === "testing" && (
        <div className="space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-green-500 transition-all duration-75"
              style={{ width: `${level * 100}%` }}
            />
          </div>
          <p className="text-[10px] text-muted-foreground">
            Sprich etwas — Live-Level wird angezeigt
          </p>
        </div>
      )}

      {status === "error" && errorMsg && <p className="text-xs text-red-300">{errorMsg}</p>}
    </div>
  );
}
