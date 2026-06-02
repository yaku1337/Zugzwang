import { MicOff, RefreshCw } from "lucide-react";
import { MicDiagnostics } from "./MicDiagnostics";
import { MicTestButton } from "./MicTestButton";

interface MicSetupHelpProps {
  onRetry?: () => void;
}

export function MicSetupHelp({ onRetry }: MicSetupHelpProps) {
  return (
    <div className="space-y-3 rounded-md border border-amber-500/30 bg-amber-500/10 p-3">
      {/* Live diagnostics */}
      <MicDiagnostics />

      {/* Quick test button */}
      <div className="rounded border border-amber-500/20 bg-background/50 p-2">
        <MicTestButton />
      </div>

      <div className="flex items-start gap-2 text-xs text-amber-100">
        <MicOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <div className="space-y-2">
          <p className="font-medium text-amber-50">Mikrofon nicht erreichbar</p>

          <div className="space-y-1">
            <p className="font-medium text-amber-50">1. Browser-Berechtigung prüfen:</p>
            <ul className="list-disc space-y-0.5 pl-4">
              <li>
                Klicke auf das <strong>Schloss-Symbol</strong> (links neben der URL)
              </li>
              <li>
                Stelle sicher, dass <strong>Mikrofon = „Zulassen"</strong> ist
              </li>
              <li>
                Falls blockiert: Klicke <strong>„Website-Berechtigungen"</strong> und erlaube Audio
              </li>
            </ul>
          </div>

          <div className="space-y-1">
            <p className="font-medium text-amber-50">2. Windows-Sound-Einstellungen:</p>
            <ul className="list-disc space-y-0.5 pl-4">
              <li>
                Rechtsklick auf Lautsprecher-Symbol in Taskleiste → „Soundeinstellungen öffnen"
              </li>
              <li>Unter „Eingabe" prüfen, ob ein Mikrofon aufgelistet ist</li>
              <li>Falls nicht: Rechtsklick → „Deaktivierte Geräte anzeigen" → Aktivieren</li>
            </ul>
          </div>

          <div className="space-y-1">
            <p className="font-medium text-amber-50">
              3. Virtuelles Mikrofon (Server ohne Hardware):
            </p>
            <p>
              Auf einem Server ohne physisches Mikrofon kannst du <strong>VB-Cable</strong> oder{" "}
              <strong>VoiceMeeter</strong> als virtuelles Mikrofon installieren.
            </p>
          </div>

          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/20 px-2 py-1 text-amber-200 hover:bg-amber-500/30"
            >
              <RefreshCw className="h-3 w-3" />
              Erneut versuchen
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
