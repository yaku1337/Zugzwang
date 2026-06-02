@echo off
REM Startet Chrome mit Mikrofon-Unterstuetzung fuer http://localhost:8080
REM Ohne HTTPS-Zertifikat - ideal fuer lokale Entwicklung

echo Starte Chrome mit Mikrofon-Berechtigung fuer localhost...
echo.

start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --unsafely-treat-insecure-origin-as-secure="http://localhost:8080" http://localhost:8080

echo Chrome gestartet. Warte auf Server...
echo.
echo Sobald die Seite geladen ist:
echo 1. Klicke auf das Mikrofon-Symbol im Chat
echo 2. Erlaube Mikrofon-Zugriff
echo 3. Sprich etwas!
echo.
pause
