// In-memory mock store for local development without external Supabase / AI dependencies.
// Activated automatically when SUPABASE_USE_MOCK=1 or when Supabase env vars are missing.

import type { Database } from "@/integrations/supabase/types";

function uuidv4() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // fallback
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export const MOCK_USER = {
  id: "mock-user-123",
  email: "dev@localhost",
  aud: "authenticated",
  role: "authenticated",
};

export const MOCK_ACCESS_TOKEN = "mock-token-for-local-dev";

export const MOCK_SESSION = {
  access_token: MOCK_ACCESS_TOKEN,
  refresh_token: "mock-refresh-token",
  expires_in: 3600,
  token_type: "bearer",
  user: MOCK_USER,
};

// ---------- In-memory tables ----------

type GameRow = Database["public"]["Tables"]["games"]["Row"];
type MessageRow = Database["public"]["Tables"]["messages"]["Row"];
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

const DEFAULT_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

let _games: GameRow[] = [
  {
    id: "550e8400-e29b-41d4-a716-446655440000",
    user_id: MOCK_USER.id,
    player_color: "white",
    opponent_mode: "engine",
    strength: "club",
    personality: "coach",
    language: "de",
    model: "google/gemini-2.5-flash",
    status: "active",
    pgn: '[Event "Mock Game"]\n\n1. e4 e5',
    current_fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
    ai_comments_enabled: true,
    created_at: new Date(Date.now() - 3600000).toISOString(),
    updated_at: new Date(Date.now() - 1800000).toISOString(),
  } as unknown as GameRow,
  {
    id: "550e8400-e29b-41d4-a716-446655440001",
    user_id: MOCK_USER.id,
    player_color: "black",
    opponent_mode: "engine",
    strength: "beginner",
    personality: "buddy",
    language: "de",
    model: "google/gemini-2.5-flash",
    status: "checkmate_loss",
    pgn: '[Event "Mock Game"]\n\n1. f3 e6 2. g4 Qh4#',
    current_fen: "rnb1kbnr/pppp1ppp/4p3/8/6Pq/5P2/PPPP3P/RNBQKBNR w KQkq - 2 3",
    ai_comments_enabled: true,
    created_at: new Date(Date.now() - 86400000).toISOString(),
    updated_at: new Date(Date.now() - 86400000).toISOString(),
  } as unknown as GameRow,
];

let _messages: MessageRow[] = [
  {
    id: 1,
    game_id: "550e8400-e29b-41d4-a716-446655440000",
    role: "assistant",
    content: "**e5** — Ein solider Eröffnungszug! Ich werde dich heute ordentlich fordern.",
    ply: 2,
    created_at: new Date(Date.now() - 1800000).toISOString(),
  } as unknown as MessageRow,
];

let _profiles: ProfileRow[] = [
  {
    id: MOCK_USER.id,
    default_settings: {
      player_color: "white",
      opponent_mode: "engine",
      strength: "club",
      personality: "coach",
      language: "de",
      board_style: "3d",
      model: "google/gemini-2.5-flash",
      tts_enabled: true,
      tts_voice_id: "auto",
      tts_language: "de-DE",
    },
  } as unknown as ProfileRow,
];

// ---------- Mock AI responses ----------

const MOCK_AI_REPLIES: Record<string, string[]> = {
  coach: [
    "Interessante Idee! Lass uns die Stellung gemeinsam analysieren.",
    "Guter Zug, aber achte auf die Schwäche deines Damenflügels.",
    "Genau das habe ich erwartet. Jetzt wird es spannend!",
  ],
  buddy: [
    "Haha, da hast du mich erwischt! Oder doch nicht?",
    "Läuft bei dir! Aber ich hab noch ein Ass im Ärmel.",
    "Boah, knapp! Lass uns weiterspielen.",
  ],
  grandmaster: [
    "Eine klassische Formation. Ich kenne acht verschiedene Fortsetzungen.",
    "Dein Zug ist theoretisch korrekt, aber ich bevorzuge die Najdorf-Variante.",
    "Präzise gespielt. Doch die Initiative liegt bei mir.",
  ],
  sarcastic: [
    "[lacht leise] Danke für das Geschenk. Ich dachte schon, du wolltest es mir heute schwer machen.",
    "Autsch. [seufzt tief] Kannst du diesen Zug noch rückgängig machen oder ist dir dein Stolz dafür im Weg?",
    "Hoffentlich sieht keiner zu. Das war... mutig. Und extrem falsch.",
    "[gähnt] Na endlich. Ich hatte schon Angst, du wärst tatsächlich gut.",
    "Süß. Du hast den offensichtlichsten Zug auf dem Brett gefunden. [kichert] Willst du jetzt einen Orden?",
    "[höhnisch] Aufstehen, bitte. Der König hat Besuch.",
    "[räuspert sich] Oh — du lebst noch? Beeindruckend.",
    "Ein blindes Huhn findet wohl auch mal ein Korn. Weiter im Text.",
  ],
};

export function getMockAiReply(personality: string): string {
  const replies = MOCK_AI_REPLIES[personality] || MOCK_AI_REPLIES.coach;
  return replies[Math.floor(Math.random() * replies.length)];
}

// ---------- Mock Supabase client ----------

export function createMockSupabaseClient() {
  function from(table: "games" | "messages" | "profiles") {
    const conditions: Record<string, unknown> = {};
    let singleMode = false;
    let maybeSingleMode = false;
    let orderCol: string | null = null;
    let orderAsc = true;
    let limitN: number | null = null;
    // Pending mutation: applied lazily once all .eq() filters are known.
    let op: "select" | "update" | "delete" = "select";
    let updateVals: Record<string, unknown> | null = null;

    function liveTable(): Record<string, unknown>[] {
      return (table === "games"
        ? _games
        : table === "messages"
          ? _messages
          : _profiles) as unknown as Record<string, unknown>[];
    }

    function matches(row: Record<string, unknown>): boolean {
      return Object.entries(conditions).every(([k, v]) => row[k] === v);
    }

    /** Executes the pending operation (select/update/delete) against the live table. */
    function execute(): { data: unknown; error: { message: string } | null } {
      const live = liveTable();

      if (op === "update") {
        for (const row of live) {
          if (matches(row)) Object.assign(row, updateVals);
        }
        return { data: null, error: null };
      }

      if (op === "delete") {
        const kept = live.filter((row) => !matches(row));
        if (table === "games") _games = kept as unknown as GameRow[];
        else if (table === "messages") _messages = kept as unknown as MessageRow[];
        else _profiles = kept as unknown as ProfileRow[];
        return { data: null, error: null };
      }

      // select
      let resultRows = live.filter((row) => matches(row));
      if (orderCol) {
        resultRows = [...resultRows].sort((a, b) => {
          const av = a[orderCol!] as string | number;
          const bv = b[orderCol!] as string | number;
          if (av < bv) return orderAsc ? -1 : 1;
          if (av > bv) return orderAsc ? 1 : -1;
          return 0;
        });
      }
      if (limitN !== null) resultRows = resultRows.slice(0, limitN);

      if (singleMode) {
        const row = resultRows[0] ?? null;
        if (!row) return { data: null, error: { message: "No rows found" } };
        return { data: row, error: null };
      }
      if (maybeSingleMode) {
        return { data: resultRows[0] ?? null, error: null };
      }
      return { data: resultRows, error: null };
    }

    const chain = {
      select: (_cols = "*") => chain,
      eq: (col: string, val: unknown) => {
        conditions[col] = val;
        return chain;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        orderCol = col;
        orderAsc = opts?.ascending ?? true;
        return chain;
      },
      limit: (n: number) => {
        limitN = n;
        return chain;
      },
      single: () => {
        singleMode = true;
        return chain;
      },
      maybeSingle: () => {
        maybeSingleMode = true;
        return chain;
      },
      insert: (vals: unknown | unknown[]) => {
        const arr = Array.isArray(vals) ? vals : [vals];
        const inserted: Record<string, unknown>[] = [];
        for (const v of arr) {
          const row = {
            ...(v as Record<string, unknown>),
            id:
              (v as Record<string, unknown>).id ??
              (table === "messages"
                ? Math.max(0, ..._messages.map((m) => Number(m.id))) + 1
                : uuidv4()),
            created_at: (v as Record<string, unknown>).created_at ?? new Date().toISOString(),
          };
          if (table === "games") _games.push(row as unknown as GameRow);
          else if (table === "messages") _messages.push(row as unknown as MessageRow);
          else _profiles.push(row as unknown as ProfileRow);
          inserted.push(row);
        }
        return {
          select: () => ({
            single: () => Promise.resolve({ data: inserted[0] ?? null, error: null }),
            maybeSingle: () => Promise.resolve({ data: inserted[0] ?? null, error: null }),
          }),
          then: (resolve: (v: unknown) => unknown) =>
            Promise.resolve({ data: inserted, error: null }).then(resolve),
        };
      },
      update: (vals: Record<string, unknown>) => {
        op = "update";
        updateVals = vals;
        return chain;
      },
      delete: () => {
        op = "delete";
        return chain;
      },
      // Terminal — Supabase builders are thenable.
      then: (resolve: (v: unknown) => unknown) => Promise.resolve(execute()).then(resolve),
    };
    return chain;
  }

  const mockClient = {
    from,
    auth: {
      getUser: () =>
        Promise.resolve({
          data: { user: MOCK_USER as unknown as { id: string; email: string } },
          error: null,
        }),
      getSession: () =>
        Promise.resolve({
          data: { session: MOCK_SESSION as unknown as { access_token: string } },
          error: null,
        }),
      getClaims: (_token: string) =>
        Promise.resolve({
          data: { claims: { sub: MOCK_USER.id, email: MOCK_USER.email } },
          error: null,
        }),
      signInWithPassword: () =>
        Promise.resolve({ data: { session: MOCK_SESSION, user: MOCK_USER }, error: null }),
      signUp: () =>
        Promise.resolve({ data: { session: MOCK_SESSION, user: MOCK_USER }, error: null }),
      signInWithOAuth: () => Promise.resolve({ data: { url: "#mock-oauth" }, error: null }),
      signOut: () => Promise.resolve({ error: null }),
      onAuthStateChange: (cb: (_e: string, session: unknown) => void) => {
        // immediately fire once with session
        setTimeout(() => cb("INITIAL_SESSION", MOCK_SESSION), 0);
        return {
          subscription: { unsubscribe: () => {} },
        };
      },
    },
  };

  return mockClient as unknown as import("@supabase/supabase-js").SupabaseClient<
    Database,
    "public"
  >;
}
