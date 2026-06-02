import { useEffect, useState, useCallback } from "react";
import { Mic, MicOff, Loader2, CheckCircle, AlertTriangle } from "lucide-react";

type MicStatus = "checking" | "granted" | "denied" | "prompt" | "error" | "notfound";

interface DiagnosticsResult {
  permissionState: MicStatus;
  deviceFound: boolean;
  deviceLabel?: string;
  error?: string;
}

export function MicDiagnostics() {
  const [result, setResult] = useState<DiagnosticsResult | null>(null);
  const [loading, setLoading] = useState(true);

  const runDiagnostics = useCallback(async () => {
    setLoading(true);
    setResult(null);

    let permissionState: MicStatus = "checking";
    let deviceFound = false;
    let deviceLabel = "";
    let error = "";

    try {
      // Step 1: Check permission API
      if (navigator.permissions?.query) {
        const perm = await navigator.permissions.query({
          name: "microphone" as PermissionName,
        });
        permissionState = perm.state as MicStatus;
      }

      // Step 2: Try to get actual stream
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        deviceFound = true;

        const tracks = stream.getAudioTracks();
        if (tracks.length > 0) {
          deviceLabel = tracks[0].label || "Unbenanntes Mikrofon";
          tracks.forEach((t) => t.stop()); // Release immediately
        }
      } else {
        error = "getUserMedia nicht verfügbar — Browser zu alt oder HTTPS erforderlich";
        permissionState = "error";
      }
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      if (err.name === "NotAllowedError" || err.message.includes("Permission")) {
        permissionState = "denied";
        error = "Berechtigung verweigert — Klicke das Schloss-Symbol in der Adresszeile";
      } else if (err.name === "NotFoundError" || err.message.includes("device not found")) {
        permissionState = "notfound";
        error = "Kein Mikrofon am System erkannt";
      } else {
        permissionState = "error";
        error = `${err.name}: ${err.message}`;
      }
    }

    setResult({ permissionState, deviceFound, deviceLabel, error });
    setLoading(false);
  }, []);

  useEffect(() => {
    void runDiagnostics();
  }, [runDiagnostics]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-muted bg-muted/50 p-3 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Prüfe Mikrofon...
      </div>
    );
  }

  if (!result) return null;

  const isOk = result.permissionState === "granted" && result.deviceFound;

  return (
    <div className="space-y-2 rounded-md border border-muted bg-background p-3 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-medium">Mikrofon-Diagnose</span>
        <button
          type="button"
          onClick={() => void runDiagnostics()}
          className="text-xs text-primary hover:underline"
        >
          Neu prüfen
        </button>
      </div>

      {/* Status */}
      <div className="flex items-center gap-2">
        {isOk ? (
          <>
            <CheckCircle className="h-4 w-4 text-green-500" />
            <span className="text-green-600">Bereit — {result.deviceLabel}</span>
          </>
        ) : (
          <>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <span className="text-amber-600">
              {result.permissionState === "denied"
                ? "Berechtigung blockiert"
                : result.permissionState === "notfound"
                  ? "Kein Mikrofon gefunden"
                  : "Fehler"}
            </span>
          </>
        )}
      </div>

      {/* Details */}
      {!isOk && (
        <div className="space-y-1.5 text-xs text-muted-foreground">
          <div>
            <strong>Berechtigung:</strong>{" "}
            {result.permissionState === "granted"
              ? "Erteilt"
              : result.permissionState === "denied"
                ? "Verweigert"
                : result.permissionState === "prompt"
                  ? "Noch nicht gefragt"
                  : result.permissionState}
          </div>
          <div>
            <strong>Gerät:</strong>{" "}
            {result.deviceFound ? result.deviceLabel || "Ja" : "Nicht erkannt"}
          </div>
          {result.error && (
            <div className="rounded bg-destructive/10 p-2 text-destructive">{result.error}</div>
          )}

          {/* Help text based on state */}
          {result.permissionState === "denied" && (
            <ol className="list-decimal space-y-1 pl-4 text-amber-700">
              <li>Klicke auf das Schloss-Symbol in der Chrome-Adresszeile</li>
              <li>Stelle sicher: Mikrofon = „Zulassen"</li>
              <li>Lade die Seite neu (F5)</li>
            </ol>
          )}
          {result.permissionState === "notfound" && (
            <ol className="list-decimal space-y-1 pl-4 text-amber-700">
              <li>Rechtsklick auf das Lautsprecher-Symbol in der Taskleiste</li>
              <li>„Soundeinstellungen öffnen"</li>
              <li>Prüfe unter „Eingabe", ob ein Mikrofon aufgelistet ist</li>
              <li>Falls nicht: Rechtsklick → „Deaktivierte Geräte anzeigen" → Aktivieren</li>
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
