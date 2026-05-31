# Zugzwang Trash-Talk Chess — Modulare Architektur

## Übersicht

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   /engine   │────▶│   /state    │◀────│    /ai      │◀────│   /server   │
│  Stockfish  │     │  Match-Zust.│     │ LLM + TTS   │     │  API-Router │
└─────────────┘     └──────┬──────┘     └─────────────┘     └──────┬──────┘
                           │                                         │
                           └─────────────────────────────────────────┘
                                           │
                                           ▼
                                    ┌─────────────┐
                                    │   Frontend  │
                                    │ React / TS  │
                                    └─────────────┘
```

---

## Modul 1: `/src/engine` — Schach-Engine

**Verantwortlichkeit:** Alles, was Stockfish betrifft. Keine React-Abhängigkeit.

### Dateien
- `engine.ts` — Worker-Lifecycle, `getBestMove()`, Eval-Parsing
- `eval.ts` — Evaluierungs-Logik (cp → Bauer, mate → Text)
- `fallback.ts` — Smart-Fallback wenn Stockfish nicht lädt

### Öffentliche API (Interface)

```ts
// engine.ts
export type EngineEval = {
  type: "cp" | "mate";
  value: number; // cp in centipawns; mate in Zügen (positiv = Engine gewinnt)
};

export type BestMoveResult = {
  uci: string;           // z.B. "e2e4" oder "e7e8q"
  eval?: EngineEval;     // undefined bei Fallback
};

export type EngineOptions = {
  skill: number;         // 0..20
  movetimeMs: number;    // z.B. 600
};

/**
 * Startet Stockfish bei Bedarf, berechnet den besten Zug für die gegebene FEN.
 * Timeout nach 5s → smartFallbackUci().
 */
export async function getBestMove(
  fen: string,
  opts: EngineOptions
): Promise<BestMoveResult>;

/**
 * Formatiert eine Engine-Eval in menschlich lesbaren Text für Prompts.
 * "Du bist 2.5 Bauern im Vorteil." / "Matt in 3 — du gewinnst."
 */
export function formatEvalForPrompt(ev: EngineEval): string;

/**
 * Smart-Fallback wenn Stockfish nicht verfügbar.
 * Bewertet captures, checks, promotions, Zentrumsfelder.
 */
export function smartFallbackUci(fen: string, strength: number): string;
```

### Abhängigkeiten
- `chess.js` (nur für legal moves im Fallback)
- Keine React-Abhängigkeiten

### Tests
- [ ] Fallback gibt immer legalen Zug zurück
- [ ] Eval-Parsing erkennt cp und mate korrekt
- [ ] Timeout nach 5s → Fallback

---

## Modul 2: `/src/ai` — LLM & TTS

**Verantwortlichkeit:** Alle KI-generierten Inhalte: Prompts, Kommentare, Sprachausgabe. Kein Schach-Logik.

### Dateien
- `prompts.ts` — Persönlichkeiten, System-Prompts, Trash-Talk-Builder
- `comment.ts` — `llmComment()` — ruft Lovable AI Gateway auf
- `tts.ts` — `speakWithElevenLabs()` Server-Funktion
- `personalities.ts` — Personality-Definitionen & Labels

### Öffentliche API (Interface)

```ts
// personalities.ts
export type Personality = "coach" | "buddy" | "grandmaster" | "sarcastic";
export type Strength = "beginner" | "club" | "strong";
export type Language = "de" | "en";

export const PERSONALITY_LABELS: Record<Personality, string>;
export const STRENGTH_LABELS: Record<Strength, string>;

// prompts.ts
export function buildSystemPrompt(opts: {
  personality: Personality;
  strength: Strength;
  language: Language;
  playerColor: "white" | "black";
}): string;

// comment.ts
export type CommentContext =
  | { kind: "blunder"; matLoss?: number; engineEval?: EngineEval }
  | { kind: "check"; engineEval?: EngineEval }
  | { kind: "endgame"; engineEval?: EngineEval }
  | { kind: "casual"; engineEval?: EngineEval };

/**
 * Generiert einen KI-Kommentar für den letzten Zug.
 * Mock-Modus: liefert statische Antworten ohne API-Call.
 */
export async function llmComment(
  fen: string,
  history: string[],
  lastMoveSan: string,
  systemPrompt: string,
  modelId: string,
  context: CommentContext,
  personality?: Personality,
): Promise<string>;

// tts.ts
export type TtsOptions = {
  text: string;
  voiceId?: string;           // z.B. "Adam", "Bella"
  modelId?: string;           // default: "eleven_multilingual_v2"
  stability?: number;         // 0..1, default 0.4
  similarityBoost?: number;   // 0..1, default 0.8
};

/**
 * Server-Funktion. Konvertiert Text in Base64-Audio (MP3).
 * Rückgabe: { audioBase64: string | null, error: string | null }
 */
export async function speakWithElevenLabs(opts: TtsOptions): Promise<{
  audioBase64: string | null;
  error: string | null;
}>;
```

### Abhängigkeiten
- `@ai-sdk/openai-compatible`, `ai` — für `generateText`
- `elevenlabs` (Package) — nur wenn man den offiziellen Client nutzen will; wir nutzen `fetch`
- `@/hooks/use-stockfish` — für `EngineEval` Typ (nur Typ-Import!)

### Tests
- [ ] buildSystemPrompt enthält Persönlichkeit + Stärke
- [ ] llmComment mit `sarcastic` + Blunder → scharfer Ton
- [ ] ElevenLabs ohne API-Key → `{ audioBase64: null, error: "..." }`

---

## Modul 3: `/src/state` — Spiel-Zustand

**Verantwortlichkeit:** Zentraler, reiner TypeScript-State. Keine UI-Logik, keine API-Calls.
Trackt: Spielphase, Stimmung, Bedenkzeit, Materialbilanz, Blunder-Erkennung.

### Dateien
- `match.ts` — `MatchState` Klasse / Store
- `phase.ts` — Spielphase-Erkennung (Eröffnung, Mittelspiel, Endspiel)
- `mood.ts` — Stimmungs-Engine (wie wütend/freudig soll die KI klingen?)
- `blunder.ts` — Blunder-Erkennung via Material-Diff

### Öffentliche API (Interface)

```ts
// match.ts
export type GameStatus =
  | "active"
  | "checkmate_win"
  | "checkmate_loss"
  | "stalemate"
  | "draw";

export type MatchSnapshot = {
  fen: string;
  pgn: string;
  status: GameStatus;
  ply: number;              // Anzahl gespielter Halbzüge
  playerColor: "white" | "black";
  turn: "w" | "b";
  isPlayerTurn: boolean;
  materialDiff: number;     // positiv = Weiß führt
  lastMoveSan?: string;
  checkSquare?: string;     // Feld des angegriffenen Königs
};

/**
 * Immutable State-Update nach einem Zug.
 * Gibt neuen Snapshot + Änderungen zurück.
 */
export function applyMove(
  snapshot: MatchSnapshot,
  uci: string,
): {
  next: MatchSnapshot;
  captured?: string;        // geschlagene Figur (lowercase)
  isCheck: boolean;
  isCheckmate: boolean;
  isPromotion: boolean;
};

// phase.ts
export type GamePhase = "opening" | "middlegame" | "endgame";

/**
 * Bestimmt die Spielphase aus FEN + Ply.
 * Endspiel: beide Seiten ≤ 2 schwere Figuren (außer Dame)
 * Eröffnung: ply ≤ 10
 */
export function detectPhase(fen: string, ply: number): GamePhase;

// mood.ts
export type AiMood = "calm" | "excited" | "mocking" | "pitying" | "dominant";

/**
 * Berechnet die Stimmung der KI aus:
 * - Eval (wie sehr führt sie?)
 * - Phase (Endspiel → ernster)
 * - Letzter Gegner-Zug (Blunder?)
 * - Schachgebot?
 */
export function calculateMood(
  eval_: EngineEval | undefined,
  phase: GamePhase,
  isBlunder: boolean,
  inCheck: boolean,
): AiMood;

// blunder.ts
/**
 * Vergleicht alte und neue Materialbilanz.
 * Rückgabe: { isBlunder: boolean, matLoss: number }
 * matLoss > 0 = Spieler hat Material verloren
 */
export function detectBlunder(
  prevMaterialDiff: number,
  newMaterialDiff: number,
  playerColor: "white" | "black",
): { isBlunder: boolean; matLoss: number };
```

### Abhängigkeiten
- `chess.js` — für Zug-Validierung, FEN, Status
- `@/hooks/use-stockfish` — für `EngineEval` Typ

### Tests
- [ ] applyMove akzeptiert nur legale Züge
- [ ] detectPhase("...") → "endgame" bei wenig Material
- [ ] detectBlunder(prev=-2, next=-5, player=white) → { isBlunder: true, matLoss: 3 }

---

## Modul 4: `/src/server` — API-Gateway

**Verantwortlichkeit:** Alle TanStack Start Server Functions. Verbindet Engine, State und AI.
Keine Business-Logik — nur Orchestrierung.

### Dateien
- `game.api.ts` — `playUserMove`, `playAiMove`, `getGame`, `listGames`
- `comment.api.ts` — `requestComment`, `chatWithAi`
- `tts.api.ts` — `speakWithElevenLabs` (Re-Export aus `/ai`)
- `settings.api.ts` — `getMySettings`, `updateBoardStyle`

### Öffentliche API (Interface)

```ts
// game.api.ts
/**
 * Spieler macht einen Zug.
 * Validiert lokal → persistiert → prüft Game-Ende → gibt FEN + Status zurück.
 */
export const playUserMove: ServerFn<{
  gameId: string;
  from: string;
  to: string;
  promotion?: string;
}, { fen: string; status: GameStatus; ply: number }>;

/**
 * KI macht einen Zug (wird vom Frontend nach playUserMove aufgerufen).
 * Nimmt UCI-Zug → validiert → persistiert.
 */
export const playAiMove: ServerFn<{
  gameId: string;
  uci: string;
}, { fen: string; status: GameStatus; ply: number }>;

/**
 * Lädt ein Spiel inkl. Nachrichten.
 */
export const getGame: ServerFn<
  { gameId: string },
  { game: GameRow; messages: MessageRow[] }
>;

/**
 * Liste aller Spiele des Users.
 */
export const listGames: ServerFn<never, { games: GameRow[] }>;

// comment.api.ts
/**
 * Generiert einen KI-Kommentar und speichert ihn.
 * Enthält jetzt engineEval für datengestützten Trash-Talk.
 */
export const requestComment: ServerFn<
  {
    gameId: string;
    context?: "blunder" | "check" | "endgame" | "casual";
    matLoss?: number;
    engineEval?: { type: "cp" | "mate"; value: number };
  },
  { reply: string | null; skipped: boolean }
>;

/**
 * Freies Chatten mit der KI.
 */
export const chatWithAi: ServerFn<
  { gameId: string; text: string },
  { ok: boolean }
>;

// tts.api.ts
export { speakWithElevenLabs } from "@/ai/tts";

// settings.api.ts
export const getMySettings: ServerFn<never, SettingsRow | null>;
export const updateBoardStyle: ServerFn<
  { board_style: string },
  { ok: boolean }
>;
```

### Abhängigkeiten
- `@/state/match` — für `applyMove`, `detectBlunder`
- `@/ai/comment` — für `llmComment`
- `@/integrations/supabase` — für DB-Persistenz

### Tests
- [ ] playUserMove mit illegalem Zug → Fehler
- [ ] playAiMove mit ungültiger UCI → Fehler
- [ ] requestComment ohne Credits → `AI_CREDITS_EXHAUSTED`

---

## Schnittstellen-Diagramm (Datenfluss)

```
Frontend (game.$gameId.tsx)
│
├─▶ playUserMove ──────────────▶ /server/game.api.ts
│                                 │
│                                 ├─▶ validate (chess.js)
│                                 ├─▶ persist (Supabase)
│                                 └─▶ return { fen, status, ply }
│
├─▶ getBestMove(fen) ──────────▶ /engine/engine.ts
│                                 │
│                                 ├─▶ Stockfish Worker
│                                 └─▶ return { uci, eval }
│
├─▶ playAiMove({ gameId, uci }) ─▶ /server/game.api.ts
│                                 │
│                                 ├─▶ validate + persist
│                                 └─▶ return { fen, status, ply }
│
├─▶ detectBlunder() ─────────────▶ /state/blunder.ts
│     ├─▶ materialDiff vorher/nachher
│     └─▶ { isBlunder, matLoss }
│
├─▶ detectPhase() ───────────────▶ /state/phase.ts
│     └─▶ "middlegame" | "endgame"
│
├─▶ calculateMood() ─────────────▶ /state/mood.ts
│     ├─▶ eval, phase, blunder, check
│     └─▶ "mocking" | "dominant" | "calm"
│
├─▶ requestComment({
│     gameId, context, matLoss, engineEval
│   }) ─────────────────────────▶ /server/comment.api.ts
│                                 │
│                                 ├─▶ buildSystemPrompt()
│                                 ├─▶ llmComment() ──▶ Lovable AI Gateway
│                                 ├─▶ persist message
│                                 └─▶ return reply
│
└─▶ speakOnce(text, opts) ───────▶ /hooks/use-speak.ts
    │
    ├─▶ ElevenLabs? ────────────▶ /server/tts.api.ts ──▶ ElevenLabs API
    │   └─▶ Base64 Audio ────────▶ new Audio().play()
    │
    └─▶ Fallback ───────────────▶ Browser SpeechSynthesis
```

---

## Migrations-Plan

| Schritt | Aktion | Betroffene Dateien |
|---------|--------|-------------------|
| 1 | Engine-Code aus `hooks/use-stockfish.ts` → `engine/engine.ts` | `use-stockfish.ts` |
| 2 | Eval-Formatter → `engine/eval.ts` | `games.functions.ts` |
| 3 | Prompt-Code aus `lib/chess-prompts.ts` → `ai/prompts.ts` | `chess-prompts.ts` |
| 4 | `llmComment` aus `lib/games.functions.ts` → `ai/comment.ts` | `games.functions.ts` |
| 5 | `tts-elevenlabs.server.ts` → `ai/tts.ts` | `tts-elevenlabs.server.ts` |
| 6 | `use-speak.ts` bleibt im `hooks/` (ist Frontend-Hook) | — |
| 7 | Server-Fn Re-Exports in `server/*.api.ts` | `games.functions.ts` |
| 8 | `match.ts`, `phase.ts`, `mood.ts`, `blunder.ts` neu | `lib/chess-helpers.ts` |
| 9 | Alte Dateien löschen / re-exportieren | — |

---

## Akzeptanzkriterien

- [ ] `src/engine` kompiliert ohne React-Importe
- [ ] `src/ai` kompiliert ohne `chess.js` Game-Logik
- [ ] `src/state` ist pure TypeScript, keine Side-Effects
- [ ] `src/server` enthält ausschließlich `createServerFn`-Wrapper
- [ ] Kein Modul importiert direkt aus einem anderen Modul — nur über definierte Interfaces
- [ ] `npm run lint` → 0 Errors

---

## Nächster Schritt

**Modul 1: `/src/engine`** — Extrahiere Stockfish-Worker, Eval-Parsing und Fallback aus `use-stockfish.ts` in saubere, testbare Engine-Funktionen.
