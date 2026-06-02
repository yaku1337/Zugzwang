import { useEffect, useRef, useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2, Send, Mic, MicOff, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { VoiceTestButton } from "@/components/VoiceTestButton";
import { MicSetupHelp } from "@/components/MicSetupHelp";
import { useVoice } from "@/hooks/use-voice";

export type ChatMessage = { id: string; role: string; content: string };

type Props = {
  messages: ChatMessage[];
  thinking: boolean;
  onSend: (text: string) => Promise<void>;
};

export function ChatPanel({ messages, thinking, onSend }: Props) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const {
    state: voiceState,
    toggle,
    lastResult,
    error: voiceError,
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    refreshDevices,
  } = useVoice();

  // Auto-send voice transcript
  useEffect(() => {
    if (lastResult?.text && !lastResult.error) {
      void handleVoiceSend(lastResult.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastResult]);

  async function handleVoiceSend(voiceText: string) {
    if (!voiceText.trim() || sending) return;
    setSending(true);
    try {
      await onSend(voiceText.trim());
    } finally {
      setSending(false);
    }
  }

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, thinking, sending]);

  // Show voice errors as toast so user sees them immediately
  useEffect(() => {
    if (voiceError) {
      toast.error(voiceError);
    }
  }, [voiceError]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v = text.trim();
    if (!v || sending) return;
    setText("");
    setSending(true);
    try {
      await onSend(v);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      <div className="flex items-center justify-end">
        <VoiceTestButton />
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {messages.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Die KI kommentiert hier ihre Züge. Du kannst sie auch jederzeit etwas fragen.
          </p>
        )}
        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="royale-fade-up flex justify-end">
              <div className="max-w-[85%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground">
                {m.content}
              </div>
            </div>
          ) : (
            <div
              key={m.id}
              className="royale-fade-up prose prose-sm dark:prose-invert max-w-none text-sm leading-relaxed"
            >
              <ReactMarkdown>{m.content}</ReactMarkdown>
            </div>
          ),
        )}
        {(thinking || sending) && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            KI denkt nach…
          </div>
        )}
        <div ref={endRef} />
      </div>
      <form onSubmit={submit} className="flex flex-col gap-1">
        <div className="flex gap-2">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Frag die KI etwas…"
            disabled={sending || voiceState === "recording"}
          />
          <Button
            type="button"
            size="icon"
            variant={
              voiceState === "recording" ? "destructive" : voiceError ? "outline" : "secondary"
            }
            disabled={sending || voiceState === "processing"}
            onClick={toggle}
            title={
              voiceState === "recording"
                ? "Klicken zum Stoppen"
                : voiceState === "processing"
                  ? "Transkribiere…"
                  : voiceError
                    ? "Mikrofon nicht verfügbar"
                    : "Spracheingabe"
            }
          >
            {voiceState === "recording" ? (
              <MicOff className="h-4 w-4 animate-pulse" />
            ) : voiceState === "processing" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </Button>
          <Button
            type="submit"
            size="icon"
            disabled={sending || !text.trim() || voiceState !== "idle"}
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </div>
        {(voiceError || devices.length > 0) && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              {voiceError && (
                <div className="flex items-center gap-1 text-xs text-destructive">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-destructive" />
                  {voiceError}
                </div>
              )}
              {devices.length > 0 && (
                <div className="flex items-center gap-1">
                  <select
                    value={selectedDeviceId}
                    onChange={(e) => setSelectedDeviceId(e.target.value)}
                    className="h-6 max-w-[140px] rounded border border-input bg-background px-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    title="Mikrofon auswählen"
                  >
                    {devices.map((d) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void refreshDevices()}
                    className="inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:text-foreground"
                    title="Geräteliste aktualisieren"
                  >
                    <RefreshCw className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
            {voiceError && devices.length === 0 && (
              <MicSetupHelp onRetry={() => void refreshDevices()} />
            )}
          </div>
        )}
      </form>
    </div>
  );
}
