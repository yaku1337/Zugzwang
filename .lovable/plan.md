## Ziel

Schach-Spiel läuft kostenlos: **Gegner = Stockfish (WASM, im Browser)**, **KI-Chatkommentare nur, wenn der Nutzer pro Spiel explizit „KI-Kommentare an" wählt**. Default = aus → 0 Credits.

## Architektur (neuer Zugfluss)

```text
User zieht im Brett (chess.js client)
        │
        ▼
playUserMove (Server)   ── validiert, speichert PGN/FEN, gibt neuen FEN zurück
        │
        ▼
Client: Stockfish-Worker bekommt FEN + Skill + Movetime
        │
        ▼
playAiMove (Server)     ── validiert AI-Zug (UCI), speichert PGN/FEN/Status
        │
        ▼  (nur wenn game.ai_comments_enabled = true)
requestComment (Server) ── LLM-Aufruf, speichert in messages
```

Damit liegt der teure LLM-Pfad nur noch hinter einem opt-in. Die Validierung bleibt server-seitig (RLS-konform, kein Cheating-Risiko).

## Änderungen im Detail

### 1. Stockfish im Browser

- npm: `stockfish` (offizielles Lichess-Build mit WASM + Web-Worker-Glue).
- Neuer Hook **`src/hooks/use-stockfish.ts`**:
  - lazy-instanziert einen Web Worker beim ersten Spielstart
  - API: `getBestMove(fen, { skill, movetimeMs }) → Promise<uci>`
  - Spricht UCI: `uci`, `isready`, `setoption name Skill Level value N`, `position fen ...`, `go movetime N`, parst `bestmove e2e4` / `bestmove e7e8q`
  - Terminiert Worker on unmount
- Strength-Mapping (in `chess-prompts.ts` ergänzen):
  - `beginner` → Skill 2, 200 ms
  - `club` → Skill 10, 600 ms
  - `strong` → Skill 20, 1500 ms

### 2. Server-Funktionen umbauen (`src/lib/games.functions.ts`)

- **Splitten** der bisherigen `playMove`:
  - `playUserMove({ gameId, from, to, promotion })` → validiert User-Zug, schreibt PGN/FEN/Status, gibt `{ status, fen, pgn }` zurück. **Kein** LLM-Aufruf mehr.
  - `playAiMove({ gameId, uci })` → lädt Spiel, prüft dass KI dran ist, wendet UCI an, schreibt PGN/FEN/Status, gibt `{ status, san, fen }` zurück. Server-seitige `chess.move({from,to,promotion})`-Validierung schützt gegen manipulierte Clients.
- **`createGame`**: bei `player_color === "black"` keinen LLM-Eröffnungszug mehr – der Client führt nach dem Laden direkt Stockfish aus und ruft `playAiMove`. Spart einen Server-LLM-Pfad komplett ein.
- **`llmMove`, `engineMove`, `aiPlayTurn`** entfernen (oder `engineMove` als Notfall-Fallback drinlassen — empfohlen: entfernen, Stockfish ist immer stärker und kostet nichts).
- **`requestComment({ gameId })`** (neu): nur wenn `game.ai_comments_enabled === true`. Holt letzten Zug aus PGN, ruft `llmComment` mit der bestehenden Personality, speichert in `messages`. Bei `402`/Fehler → typed error `AI_CREDITS_EXHAUSTED`, KEIN automatischer Retry.
- **`chatWithAi`** bleibt wie es ist (User tippt explizit → er weiß, dass es Credits kostet).

### 3. Datenmodell

- Migration: Spalte **`ai_comments_enabled boolean not null default false`** auf `games`.
- `createGame`-Input erweitern um `ai_comments_enabled` (Default `false`).
- TS-Typ `GameRow` erweitern.

### 4. Frontend Game-Screen

- **Game-Route (`src/routes/_authenticated/game/$gameId.tsx`** oder wo immer der Game-Screen liegt):
  - Lädt `useStockfish()`-Hook
  - `useMutation` für `playUserMove`. `onSuccess`: wenn Status noch `active`, sofort `getBestMove(fen)` ausführen, danach `playAiMove`-Mutation.
  - Wenn `ai_comments_enabled` true: nach erfolgreichem `playAiMove` → `requestComment`. Bei `AI_CREDITS_EXHAUSTED` einmal-Toast „Credits leer – Kommentare bis zum Aufladen aus" und für die laufende Session lokal ausschalten.
  - „Denkanzeige": kleiner Spinner / „Stockfish denkt …" während `getBestMove` läuft.
- **NewGameDialog**:
  - `opponent_mode`-Auswahl entfällt (immer Stockfish). Falls UI-Konsistenz wichtig: das Feld auf einen festen Wert setzen und in DB als `"engine"` weiterführen.
  - Neuer Switch: **„KI-Kommentare nach jedem Zug aktivieren (verbraucht Credits)"**, default aus.
- **Im laufenden Spiel**: kleiner Toggle im Chat-Panel-Header („KI-Kommentare an/aus") – aktualisiert `games.ai_comments_enabled` über neue Server-fn `setAiCommentsEnabled`.

### 5. Aufräumen

- `ai-gateway.server.ts`, `chess-prompts.ts`, `ai-models.ts` bleiben (werden noch für `chatWithAi` + optionalen Kommentar gebraucht).
- Import `js-chess-engine` + LLM-Move-Pfad entfernen.

## Out of Scope

- Kein Mehrspieler-Modus.
- Kein Eröffnungsbuch.
- TTS-Provider-Entscheidung bleibt offen (ist eine separate Frage).
- Stockfish-Difficulty-Slider zusätzlich zu `strength` – erstmal nur das vorhandene 3-stufige Mapping.

## Risiken / Hinweise

- **`stockfish`-Package + WASM**: muss als statisches Asset/Worker geladen werden, nicht im SSR-Bundle. Loader läuft client-only (`useEffect` / `"use client"`-äquivalent durch `if (typeof window === "undefined") return`).
- Migration ist additiv (Default `false`) → bestehende Spiele laufen weiter (mit Kommentaren aus).
- Server-Validierung des AI-Zugs ist Pflicht, sonst könnte ein manipulierter Client beliebige Züge als „KI" einreichen.
