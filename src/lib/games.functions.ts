import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { Chess } from "chess.js";
import { generateText } from "ai";
import { buildSystemPrompt, type Language, type Personality, type Strength } from "./chess-prompts";
import { createLovableAiGatewayProvider, getLovableApiKeyOrThrow } from "./ai-gateway.server";
import { DEFAULT_MODEL, type ModelId } from "./ai-models";
import { getMockAiReply } from "./mock-data";
import type { EngineEval } from "@/engine/types";
import { llmComment } from "@/ai/comment";

const USE_MOCK = process.env.SUPABASE_USE_MOCK === "1";

const DEFAULT_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const MODEL_IDS = [
  "google/gemini-3-flash-preview",
  "google/gemini-2.5-flash",
  "google/gemini-2.5-pro",
  "openai/gpt-5-mini",
  "openai/gpt-5",
] as const;

type GameRow = {
  id: string;
  user_id: string;
  player_color: "white" | "black";
  opponent_mode: "llm" | "engine";
  strength: Strength;
  personality: Personality;
  language: Language;
  model: ModelId;
  status: string;
  pgn: string;
  current_fen: string;
  ai_comments_enabled: boolean;
  created_at: string;
  updated_at: string;
};

export const AI_CREDITS_EXHAUSTED = "AI_CREDITS_EXHAUSTED";

function computeStatus(chess: Chess, playerColor: "white" | "black"): GameRow["status"] {
  if (chess.isCheckmate()) {
    const loserIsPlayer = (chess.turn() === "w") === (playerColor === "white");
    return loserIsPlayer ? "checkmate_loss" : "checkmate_win";
  }
  if (chess.isStalemate()) return "stalemate";
  if (chess.isDraw() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial())
    return "draw";
  return "active";
}

function historyFromPgn(pgn: string): string[] {
  if (!pgn) return [];
  const c = new Chess();
  try {
    c.loadPgn(pgn);
    return c.history();
  } catch {
    return [];
  }
}

function isCreditsError(err: unknown): boolean {
  const e = err as { statusCode?: number; status?: number; message?: string } | undefined;
  if (!e) return false;
  if (e.statusCode === 402 || e.status === 402) return true;
  const msg = typeof e.message === "string" ? e.message.toLowerCase() : "";
  return msg.includes("payment required") || msg.includes("not enough credits");
}

// ---------- Server Functions ----------

export const listGames = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("games")
      .select("*")
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { games: (data ?? []) as GameRow[] };
  });

export const getGame = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ gameId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { data: game, error } = await context.supabase
      .from("games")
      .select("*")
      .eq("id", data.gameId)
      .single();
    if (error) throw new Error(error.message);
    const { data: messages, error: mErr } = await context.supabase
      .from("messages")
      .select("*")
      .eq("game_id", data.gameId)
      .order("created_at", { ascending: true });
    if (mErr) throw new Error(mErr.message);
    return { game: game as GameRow, messages: messages ?? [] };
  });

export const createGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        player_color: z.enum(["white", "black"]),
        strength: z.enum(["beginner", "club", "strong"]),
        personality: z.enum(["coach", "buddy", "grandmaster", "sarcastic"]),
        language: z.enum(["de", "en"]).default("de"),
        model: z.enum(MODEL_IDS).default(DEFAULT_MODEL),
        ai_comments_enabled: z.boolean().default(true),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const { data: game, error } = await context.supabase
      .from("games")
      .insert({
        user_id: context.userId,
        player_color: data.player_color,
        // opponent_mode is kept in the schema for backwards compatibility,
        // but the actual opponent is always Stockfish (in the browser).
        opponent_mode: "engine",
        strength: data.strength,
        personality: data.personality,
        language: data.language,
        model: data.model,
        ai_comments_enabled: data.ai_comments_enabled,
        pgn: "",
        current_fen: DEFAULT_FEN,
        status: "active",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { gameId: game.id as string };
  });

/** User plays their move. Validates and persists. No AI work happens here. */
export const playUserMove = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        gameId: z.string().uuid(),
        from: z.string().min(2).max(2),
        to: z.string().min(2).max(2),
        promotion: z.string().optional(),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const { data: game, error } = await context.supabase
      .from("games")
      .select("*")
      .eq("id", data.gameId)
      .single();
    if (error) throw new Error(error.message);
    const g = game as GameRow;
    if (g.status !== "active") throw new Error("Spiel ist beendet");

    const chess = new Chess();
    if (g.pgn) chess.loadPgn(g.pgn);

    const userTurnColor = g.player_color === "white" ? "w" : "b";
    if (chess.turn() !== userTurnColor) throw new Error("Du bist nicht am Zug");

    let userMove;
    try {
      userMove = chess.move({ from: data.from, to: data.to, promotion: data.promotion });
    } catch {
      throw new Error("Ungültiger Zug");
    }
    if (!userMove) throw new Error("Ungültiger Zug");

    const status = computeStatus(chess, g.player_color);
    await context.supabase
      .from("games")
      .update({ pgn: chess.pgn(), current_fen: chess.fen(), status })
      .eq("id", g.id);

    return { ok: true, status, fen: chess.fen(), san: userMove.san };
  });

/** AI (Stockfish) plays a move. Client passes the UCI from the local engine; server validates. */
export const playAiMove = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        gameId: z.string().uuid(),
        // UCI like "e2e4" or "e7e8q"
        uci: z
          .string()
          .min(4)
          .max(5)
          .regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/i, "Ungültige UCI-Notation"),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const { data: game, error } = await context.supabase
      .from("games")
      .select("*")
      .eq("id", data.gameId)
      .single();
    if (error) throw new Error(error.message);
    const g = game as GameRow;
    if (g.status !== "active") throw new Error("Spiel ist beendet");

    const chess = new Chess();
    if (g.pgn) chess.loadPgn(g.pgn);

    const aiColor = g.player_color === "white" ? "b" : "w";
    // Idempotent: if it's no longer the AI's turn (duplicate call after a prior
    // playAiMove already persisted), just return the current state instead of
    // throwing — the client may fire this twice via invalidate + effect races.
    if (chess.turn() !== aiColor) {
      return {
        ok: true,
        status: g.status as ReturnType<typeof computeStatus>,
        san: "",
        fen: chess.fen(),
        ply: chess.history().length,
        skipped: true as const,
      };
    }

    const from = data.uci.slice(0, 2).toLowerCase();
    const to = data.uci.slice(2, 4).toLowerCase();
    const promotion = data.uci.length > 4 ? data.uci.slice(4).toLowerCase() : undefined;

    let aiMove;
    try {
      aiMove = chess.move({ from, to, promotion });
    } catch {
      throw new Error("KI-Zug ist nicht legal");
    }
    if (!aiMove) throw new Error("KI-Zug ist nicht legal");

    const status = computeStatus(chess, g.player_color);
    const ply = chess.history().length;
    await context.supabase
      .from("games")
      .update({ pgn: chess.pgn(), current_fen: chess.fen(), status })
      .eq("id", g.id);

    return { ok: true, status, san: aiMove.san, fen: chess.fen(), ply };
  });

/**
 * Generates an AI personality comment for the last move and stores it in messages.
 * Only runs when the game has `ai_comments_enabled = true`. Costs Lovable AI credits.
 * Throws an Error with message `AI_CREDITS_EXHAUSTED` when the gateway returns 402.
 */
export const requestComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        gameId: z.string().uuid(),
        context: z.enum(["blunder", "check", "endgame", "casual"]).optional(),
        matLoss: z.number().optional(),
        engineEval: z.object({ type: z.enum(["cp", "mate"]), value: z.number() }).optional(),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const { data: game, error } = await context.supabase
      .from("games")
      .select("*")
      .eq("id", data.gameId)
      .single();
    if (error) throw new Error(error.message);
    const g = game as GameRow;
    if (!g.ai_comments_enabled) return { reply: null as string | null, skipped: true };

    const history = historyFromPgn(g.pgn);
    const lastSan = history[history.length - 1];
    if (!lastSan) return { reply: null, skipped: true };

    const systemPrompt = buildSystemPrompt({
      personality: g.personality,
      strength: g.strength,
      language: g.language,
      playerColor: g.player_color,
    });

    try {
      const text = await llmComment(
        g.current_fen,
        history,
        lastSan,
        systemPrompt,
        (g.model ?? DEFAULT_MODEL) as ModelId,
        { kind: data.context ?? "casual", matLoss: data.matLoss, engineEval: data.engineEval },
        g.personality as Personality,
      );
      const ply = history.length;
      await context.supabase.from("messages").insert({
        game_id: g.id,
        role: "assistant",
        content: `**${lastSan}** — ${text}`,
        ply,
      });
      return { reply: text, skipped: false };
    } catch (e) {
      if (isCreditsError(e)) throw new Error(AI_CREDITS_EXHAUSTED);
      console.error("requestComment failed", e);
      throw new Error(e instanceof Error ? e.message : "Kommentar fehlgeschlagen");
    }
  });

export const setAiCommentsEnabled = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ gameId: z.string().uuid(), enabled: z.boolean() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("games")
      .update({ ai_comments_enabled: data.enabled })
      .eq("id", data.gameId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const chatWithAi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ gameId: z.string().uuid(), text: z.string().min(1).max(2000) }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const { data: game, error } = await context.supabase
      .from("games")
      .select("*")
      .eq("id", data.gameId)
      .single();
    if (error) throw new Error(error.message);
    const g = game as GameRow;

    // Save user message
    await context.supabase
      .from("messages")
      .insert({ game_id: g.id, role: "user", content: data.text });

    // Recent chat history
    const { data: recent } = await context.supabase
      .from("messages")
      .select("role, content")
      .eq("game_id", g.id)
      .order("created_at", { ascending: false })
      .limit(20);
    const chatHistory = (recent ?? []).reverse();

    const systemPrompt =
      buildSystemPrompt({
        personality: g.personality,
        strength: g.strength,
        language: g.language,
        playerColor: g.player_color,
      }) +
      `\n\nAktuelle Stellung (FEN): ${g.current_fen}\nBisherige Züge: ${historyFromPgn(g.pgn).join(" ") || "(keine)"}`;

    try {
      let replyText: string;
      if (USE_MOCK) {
        replyText = getMockAiReply(g.personality as Personality);
      } else {
        const key = getLovableApiKeyOrThrow();
        const gateway = createLovableAiGatewayProvider(key);
        const model = gateway((g.model ?? DEFAULT_MODEL) as ModelId);
        const { text } = await generateText({
          model,
          system: systemPrompt,
          messages: chatHistory.map((m) => ({
            role: m.role === "user" ? ("user" as const) : ("assistant" as const),
            content: m.content,
          })),
        });
        replyText = text;
      }

      await context.supabase
        .from("messages")
        .insert({ game_id: g.id, role: "assistant", content: replyText });

      return { reply: replyText };
    } catch (e) {
      if (isCreditsError(e)) throw new Error(AI_CREDITS_EXHAUSTED);
      throw e;
    }
  });

export const resignGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ gameId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("games")
      .update({ status: "resigned" })
      .eq("id", data.gameId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ gameId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.from("games").delete().eq("id", data.gameId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
