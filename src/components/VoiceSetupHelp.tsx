import { AlertTriangle, Download, ExternalLink } from "lucide-react";

export function VoiceSetupHelp() {
  return (
    <div className="space-y-3 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-100">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <div className="space-y-2">
          <p className="font-medium text-amber-50">Keine deutsche Stimme gefunden</p>
          <p>
            Dein System hat aktuell keine deutsche Text-to-Speech-Stimme installiert. Die KI kann
            daher nicht sprechen.
          </p>

          <div className="space-y-2 pt-1">
            <p className="font-medium text-amber-50">Windows — Stimmen installieren:</p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                <strong>Einstellungen</strong> öffnen → <strong>Zeit und Sprache</strong> →{" "}
                <strong>Sprache und Region</strong>
              </li>
              <li>
                Auf <strong>Deutsch</strong> klicken → <strong>Optionen</strong>
              </li>
              <li>
                Unter <strong>Sprachfunktionen</strong> auf <strong>Hinzufügen</strong> klicken
              </li>
              <li>
                <strong>Deutsche Stimmen</strong> auswählen (z. B. "Hedda", "Katja", "Stefan")
              </li>
              <li>Seite neu laden — die Stimmen erscheinen dann automatisch</li>
            </ol>
          </div>

          <div className="space-y-1 pt-1">
            <p className="font-medium text-amber-50">Alternative:</p>
            <p>
              Nutze <strong>ElevenLabs</strong> in den Einstellungen (Sprachausgabe → ElevenLabs).
              Das klingt natürlicher und braucht keine lokalen Stimmen — nur einen API-Key in der{" "}
              <code>.env</code>.
            </p>
          </div>

          <a
            href="https://support.microsoft.com/de-de/windows/hinzuf%C3%BCgen-von-sprachfunktionen-zu-windows-96f1f0df-6543-4b36-97a0-3786d3d22da8"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 pt-1 text-amber-300 hover:underline"
          >
            <ExternalLink className="h-3 w-3" />
            Microsoft Hilfe: Sprachfunktionen hinzufügen
          </a>
        </div>
      </div>
    </div>
  );
}
