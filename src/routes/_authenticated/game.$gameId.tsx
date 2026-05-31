import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQueryClient, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import {
  getGame,
  playUserMove,
  playAiMove,
  requestComment,
  setAiCommentsEnabled,
  chatWithAi,
  resignGame,
  AI_CREDITS_EXHAUSTED,
} from "@/lib/games.functions";
import { getMySettings, updateBoardStyle } from "@/lib/settings.functions";
import { useStockfish, strengthToStockfish } from "@/hooks/use-stockfish";
import type { EngineEval } from "@/engine/types";
import { useSpeak } from "@/hooks/use-speak";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Flag, Box, Grid2x2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { StatusBar } from "@/components/game/StatusBar";
import { Board } from "@/components/game/Board";
import { BoardFrame } from "@/components/game/BoardFrame";
import { PlayerPanel } from "@/components/game/PlayerPanel";
import { MoveList } from "@/components/game/MoveList";
import { ChatPanel } from "@/components/game/ChatPanel";
import { CommentBubble } from "@/components/game/CommentBubble";
import { GameOverDialog } from "@/components/game/GameOverDialog";
import {
  capturedPieces,
  kingSquareInCheck,
  materialDiff,
  pairMoves,
  parseLastMove,
} from "@/lib/chess-helpers";
import { PERSONALITY_LABELS, STRENGTH_LABELS, type Strength } from "@/lib/chess-prompts";

const gameQuery = (gameId: string) =>
  queryOptions({
    queryKey: ["game", gameId],
    queryFn: () => getGame({ data: { gameId } }),
  });

export const Route = createFileRoute("/_authenticated/game/$gameId")({
  head: () => ({ meta: [{ title: "Partie" }] }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(gameQuery(params.gameId)),
  component: GamePage,
  errorComponent: ({ error }) => (
    <div className="rounded-md border border-destructive/50 p-4 text-sm">
      Fehler: {error.message}
    </div>
  ),
});

function GamePage() {
  const { gameId } = Route.useParams();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(gameQuery(gameId));
  const userMove = useServerFn(playUserMove);
  const aiMove = useServerFn(playAiMove);
  const comment = useServerFn(requestComment);
  const setComments = useServerFn(setAiCommentsEnabled);
  const chat = useServerFn(chatWithAi);
  const resign = useServerFn(resignGame);
  const fetchSettings = useServerFn(getMySettings);
  const persistBoardStyle = useServerFn(updateBoardStyle);
  const { getBestMove } = useStockfish();
  const { speakOnce, stop: stopSpeaking } = useSpeak();
  const [aiThinking, setAiThinking] = useState(false);
  // Local "kill switch" — flips off automatically when credits run out so we
  // don't spam the toast or burn through retries.
  const [commentsBlocked, setCommentsBlocked] = useState(false);

  const { data: settings } = useQuery({
    queryKey: ["my-settings"],
    queryFn: () => fetchSettings(),
    staleTime: 5 * 60_000,
  });
  const boardStyle = settings?.board_style ?? "3d";

  function toggleBoardStyle() {
    const next = boardStyle === "3d" ? "2d" : "3d";
    qc.setQueryData(["my-settings"], settings ? { ...settings, board_style: next } : undefined);
    persistBoardStyle({ data: { board_style: next } }).catch(() => {
      toast.error("Brett-Stil konnte nicht gespeichert werden");
    });
  }

  const game = data.game;
  const commentsOn = !!(game as { ai_comments_enabled?: boolean }).ai_comments_enabled;
  const fen = useMemo(() => {
    const c = new Chess();
    if (game.pgn) {
      try {
        c.loadPgn(game.pgn);
      } catch {
        /* ignore */
      }
    }
    return c.fen();
  }, [game.pgn]);

  const inCheck = useMemo(() => {
    try {
      return new Chess(fen).inCheck();
    } catch {
      return false;
    }
  }, [fen]);

  const lastMove = useMemo(() => parseLastMove(game.pgn), [game.pgn]);
  const pairs = useMemo(() => pairMoves(game.pgn), [game.pgn]);
  const checkSquare = useMemo(() => kingSquareInCheck(fen), [fen]);
  const matDiff = useMemo(() => materialDiff(fen), [fen]);
  const captured = useMemo(() => capturedPieces(game.pgn), [game.pgn]);
  const plyCount = useMemo(() => {
    try {
      const c = new Chess();
      if (game.pgn) c.loadPgn(game.pgn);
      return c.history().length;
    } catch {
      return 0;
    }
  }, [game.pgn]);

  const playerColor = game.player_color as "white" | "black";
  const opponentColor: "white" | "black" = playerColor === "white" ? "black" : "white";
  const turnChar = fen.split(" ")[1];
  const isPlayerTurn =
    game.status === "active" && turnChar === (playerColor === "white" ? "w" : "b") && !aiThinking;
  const isOpponentTurn = game.status === "active" && !isPlayerTurn;

  const personalityLabel =
    PERSONALITY_LABELS[game.personality as keyof typeof PERSONALITY_LABELS] ?? game.personality;
  const strengthLabel =
    STRENGTH_LABELS[game.strength as keyof typeof STRENGTH_LABELS] ?? game.strength;

  // Eigene Material-Bilanz aus Spielersicht (positiv = wir führen).
  const playerMat = playerColor === "white" ? matDiff : -matDiff;
  const prevPlayerMatRef = useRef<number>(playerMat);
  const lastAutoCommentPlyRef = useRef<number>(-99);

  // Severity-Tracking pro Assistenz-Nachricht — die Sprechblase zeigt sich härter
  // wenn die KI auf einen Blunder reagiert.
  type Severity = "blunder" | "check" | "endgame" | "casual";
  const pendingSeverityRef = useRef<Severity | null>(null);
  const [severityById, setSeverityById] = useState<Record<string, Severity>>({});

  async function maybeAutoComment(opts: {
    blunder: boolean;
    matLoss: number;
    inCheckAgainstPlayer: boolean;
    gameEnded: boolean;
    ply: number;
    engineEval?: EngineEval;
  }) {
    if (!commentsOn || commentsBlocked) return;
    const { blunder, matLoss, inCheckAgainstPlayer, gameEnded, ply, engineEval } = opts;
    const tooSoon = ply - lastAutoCommentPlyRef.current < 2;
    // Blunder & Schach → fast immer reden. Sonst nur gelegentlich für Geplänkel.
    const triggered =
      gameEnded ||
      ((blunder || inCheckAgainstPlayer) && !tooSoon) ||
      (!tooSoon && Math.random() < 0.18);
    if (!triggered) return;
    lastAutoCommentPlyRef.current = ply;
    const ctx: Severity = gameEnded
      ? "endgame"
      : blunder
        ? "blunder"
        : inCheckAgainstPlayer
          ? "check"
          : "casual";
    pendingSeverityRef.current = ctx;
    try {
      await comment({
        data: {
          gameId,
          context: ctx,
          matLoss: blunder ? Math.abs(matLoss) : undefined,
          engineEval,
        },
      });
      qc.invalidateQueries({ queryKey: ["game", gameId] });
    } catch (e) {
      pendingSeverityRef.current = null;
      const msg = e instanceof Error ? e.message : "";
      if (msg === AI_CREDITS_EXHAUSTED) {
        setCommentsBlocked(true);
        toast.error("KI-Credits leer — Kommentare bis zum Aufladen pausiert.");
      }
    }
  }

  async function runAiTurn(fenAfterUser: string, prevMat: number) {
    const sf = strengthToStockfish(game.strength as Strength);
    let engineResult: { uci: string; eval?: EngineEval };
    try {
      engineResult = await getBestMove(fenAfterUser, sf);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Engine-Fehler");
      return;
    }
    const { uci, eval: engineEval } = engineResult;
    let aiRes;
    try {
      aiRes = await aiMove({ data: { gameId, uci } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "KI-Zug fehlgeschlagen");
      return;
    }
    if (aiRes.status === "checkmate_win") toast.success("Schachmatt — du gewinnst!");
    else if (aiRes.status === "checkmate_loss") toast.error("Schachmatt — du verlierst.");
    else if (aiRes.status === "draw" || aiRes.status === "stalemate") toast.info("Remis / Patt");

    let blunder = false;
    let inCheckAgainstPlayer = false;
    let matLoss = 0;
    try {
      const newDiff = materialDiff(aiRes.fen);
      const newPlayerMat = playerColor === "white" ? newDiff : -newDiff;
      matLoss = newPlayerMat - prevMat; // negativ = Spieler hat verloren
      blunder = matLoss <= -2;
      const c = new Chess(aiRes.fen);
      const playerToMoveChar = playerColor === "white" ? "w" : "b";
      inCheckAgainstPlayer = c.turn() === playerToMoveChar && c.inCheck();
    } catch {
      /* ignore */
    }

    await maybeAutoComment({
      blunder,
      matLoss,
      inCheckAgainstPlayer,
      gameEnded: aiRes.status !== "active",
      ply: aiRes.ply ?? 0,
      engineEval,
    });
  }

  function handleMove(from: string, to: string): boolean {
    if (!isPlayerTurn) return false;
    // Validate locally first; if illegal let react-chessboard snap the piece back.
    try {
      const test = new Chess(fen);
      const move = test.move({ from, to, promotion: "q" });
      if (!move) return false;
    } catch {
      return false;
    }
    const prevMat = prevPlayerMatRef.current;
    setAiThinking(true);
    void (async () => {
      try {
        const res = await userMove({ data: { gameId, from, to, promotion: "q" } });
        qc.invalidateQueries({ queryKey: ["game", gameId] });
        if (res.status === "checkmate_win") {
          toast.success("Schachmatt — du gewinnst!");
        } else if (res.status === "checkmate_loss") {
          toast.error("Schachmatt — du verlierst.");
        } else if (res.status === "draw" || res.status === "stalemate") {
          toast.info("Remis / Patt");
        } else if (res.status === "active") {
          await runAiTurn(res.fen, prevMat);
        }
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Zug fehlgeschlagen");
        // Force a refresh so the board re-syncs with the server state
        qc.invalidateQueries({ queryKey: ["game", gameId] });
      } finally {
        qc.invalidateQueries({ queryKey: ["games"] });
        setAiThinking(false);
      }
    })();
    return true;
  }

  // If it's the AI's turn on load (e.g. user is Black), trigger one AI move.
  const openingFiredRef = useRef(false);
  const shouldOpen =
    game.status === "active" && turnChar !== (playerColor === "white" ? "w" : "b") && !aiThinking;
  useEffect(() => {
    if (!shouldOpen || openingFiredRef.current) return;
    openingFiredRef.current = true;
    setAiThinking(true);
    void (async () => {
      try {
        await runAiTurn(fen, playerMat);
      } finally {
        qc.invalidateQueries({ queryKey: ["game", gameId] });
        setAiThinking(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldOpen]);

  async function handleResign() {
    if (!confirm("Wirklich aufgeben?")) return;
    try {
      await resign({ data: { gameId } });
      qc.invalidateQueries({ queryKey: ["game", gameId] });
      qc.invalidateQueries({ queryKey: ["games"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Aufgeben fehlgeschlagen");
    }
  }

  async function handleChatSend(text: string) {
    try {
      await chat({ data: { gameId, text } });
      qc.invalidateQueries({ queryKey: ["game", gameId] });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Chat fehlgeschlagen";
      toast.error(msg === AI_CREDITS_EXHAUSTED ? "KI-Credits leer — bitte aufladen." : msg);
    }
  }

  async function handleToggleComments(enabled: boolean) {
    // optimistic
    qc.setQueryData(["game", gameId], (prev: unknown) => {
      if (!prev || typeof prev !== "object") return prev;
      const p = prev as { game: { ai_comments_enabled?: boolean } };
      return { ...p, game: { ...p.game, ai_comments_enabled: enabled } };
    });
    if (enabled) setCommentsBlocked(false);
    try {
      await setComments({ data: { gameId, enabled } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Konnte Einstellung nicht speichern");
      qc.invalidateQueries({ queryKey: ["game", gameId] });
    }
  }

  const isOver = game.status !== "active";
  const rematchSettings = {
    player_color: playerColor,
    strength: game.strength as "beginner" | "club" | "strong",
    personality: game.personality as "coach" | "buddy" | "grandmaster" | "sarcastic",
    language: game.language as "de" | "en",
    ai_comments_enabled: commentsOn,
  };

  // Panels — Reihenfolge in der Spalte: oben = oben des Bretts.
  // `capturedByMe` = Figuren, die DIESER Spieler erbeutet hat (= Schläge der eigenen Farbe).
  const opponentPanel = (
    <PlayerPanel
      title={opponentColor === "white" ? "Weiß (KI)" : "Schwarz (KI)"}
      name="Stockfish"
      subline={`${personalityLabel} · ${strengthLabel}`}
      avatar="🤖"
      isActive={isOpponentTurn}
      color={opponentColor}
      capturedByMe={opponentColor === "white" ? captured.black : captured.white}
      materialDiff={matDiff}
    />
  );
  const myPanel = (
    <PlayerPanel
      title={playerColor === "white" ? "Weiß (Du)" : "Schwarz (Du)"}
      name="Spieler"
      subline={game.language.toUpperCase()}
      avatar="👤"
      isActive={isPlayerTurn}
      color={playerColor}
      capturedByMe={playerColor === "white" ? captured.black : captured.white}
      materialDiff={matDiff}
    />
  );

  const chatHeader = (
    <div className="mb-2 flex items-center justify-between gap-2 px-1">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
        <Sparkles className="h-3 w-3" />
        KI-Kommentare
      </div>
      <Switch checked={commentsOn} onCheckedChange={handleToggleComments} />
    </div>
  );

  // Synchronisiere prev-Material-Snapshot bei jedem Stellungswechsel — die Heuristik
  // vergleicht „vor meinem Zug" gegen „nach KI-Antwort".
  useEffect(() => {
    prevPlayerMatRef.current = playerMat;
  }, [playerMat]);

  // Neuester KI-Kommentar als schwebende Sprechblase überm Brett.
  const latestAssistant = useMemo(() => {
    for (let i = data.messages.length - 1; i >= 0; i--) {
      const m = data.messages[i];
      if (m.role === "assistant") return m;
    }
    return null;
  }, [data.messages]);

  // Wenn ein neuer Assistenz-Kommentar reinkommt UND wir vorher eine Severity
  // gesetzt haben (Blunder/Schach/Endgame), konsumieren und der Message-ID zuordnen.
  useEffect(() => {
    if (!latestAssistant?.id) return;
    if (severityById[latestAssistant.id]) return;
    const pending = pendingSeverityRef.current;
    if (!pending) return;
    pendingSeverityRef.current = null;
    setSeverityById((m) => ({ ...m, [latestAssistant.id]: pending }));
  }, [latestAssistant?.id, severityById]);

  // Sprachausgabe — jeder neue Assistenz-Kommentar wird genau einmal gesprochen.
  // Browser-natives SpeechSynthesis: kein API-Key, sofort, mit Cancel-Schutz.
  const elVoiceId =
    settings?.tts_provider === "elevenlabs" ? settings?.tts_elevenlabs_voice_id : undefined;
  useEffect(() => {
    if (!latestAssistant?.id || !latestAssistant.content) return;
    if (!settings?.tts_enabled) return;
    speakOnce(latestAssistant.id, latestAssistant.content, {
      lang: settings?.tts_language ?? game.language ?? "de",
      voiceName: settings?.tts_voice_id,
      elevenLabsVoiceId: elVoiceId,
    });
  }, [
    latestAssistant?.id,
    latestAssistant?.content,
    settings?.tts_enabled,
    settings?.tts_provider,
    settings?.tts_language,
    settings?.tts_voice_id,
    settings?.tts_elevenlabs_voice_id,
    elVoiceId,
    game.language,
    speakOnce,
  ]);

  // Stoppe laufende Sprachausgabe beim Verlassen der Partie.
  useEffect(() => () => stopSpeaking(), [stopSpeaking]);

  const bubbleSeverity: Severity =
    (latestAssistant && severityById[latestAssistant.id]) || "casual";

  const bubbleNode = (
    <CommentBubble
      commentKey={latestAssistant?.id ?? null}
      text={latestAssistant?.content ?? null}
      severity={bubbleSeverity}
      durationMs={
        bubbleSeverity === "blunder" ? 14000 : bubbleSeverity === "endgame" ? 20000 : 9000
      }
    />
  );

  return (
    <div className="theme-royale min-h-screen px-4 py-6 sm:px-6 sm:py-8">
      {/* Topbar — minimal, royale Tönung */}
      <div className="mx-auto mb-6 flex max-w-[1280px] items-center justify-between gap-2">
        <Link
          to="/"
          className="royale-hover-lift font-display inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em]"
          style={{
            backgroundColor: "var(--royale-surface)",
            border: "1px solid var(--royale-border)",
            color: "var(--royale-text-muted)",
          }}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Übersicht
        </Link>
        <div className="flex items-center gap-2">
          <IconButton
            onClick={toggleBoardStyle}
            title={`Brett auf ${boardStyle === "3d" ? "2D" : "3D"} umschalten`}
          >
            {boardStyle === "3d" ? <Grid2x2 className="h-4 w-4" /> : <Box className="h-4 w-4" />}
          </IconButton>
          {!isOver && (
            <button
              onClick={handleResign}
              className="royale-hover-lift font-display inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em]"
              style={{
                backgroundColor: "var(--royale-surface)",
                border: "1px solid rgba(192,57,43,0.4)",
                color: "#ff6b6b",
              }}
            >
              <Flag className="h-3.5 w-3.5" />
              Aufgeben
            </button>
          )}
        </div>
      </div>

      {/* Desktop (lg): 3 Spalten — Gegner · Brett+Status · Spieler+Verlauf+Chat */}
      <div className="mx-auto hidden max-w-[1280px] lg:grid lg:grid-cols-[280px_minmax(0,1fr)_320px] lg:gap-5">
        <div className="space-y-4">{opponentPanel}</div>

        <div className="space-y-4">
          <StatusBar
            status={game.status}
            isPlayerTurn={isPlayerTurn}
            aiThinking={aiThinking}
            inCheck={inCheck}
            personality={game.personality}
            strength={game.strength}
            language={game.language}
            opponentMode={game.opponent_mode}
            materialDiff={matDiff}
          />
          <div className="relative">
            <BoardFrame>
              <Board
                fen={fen}
                playerColor={playerColor}
                lastMove={lastMove}
                checkSquare={checkSquare}
                canDrag={isPlayerTurn}
                onMove={handleMove}
                boardId={`board-${gameId}`}
                style={boardStyle}
              />
            </BoardFrame>
            {bubbleNode}
          </div>
        </div>

        <div className="space-y-4">
          {myPanel}
          <Tabs defaultValue="moves">
            <TabsList
              className="grid w-full grid-cols-2 rounded-md"
              style={{
                backgroundColor: "var(--royale-surface-2)",
                border: "1px solid var(--royale-border)",
              }}
            >
              <TabsTrigger value="moves" className="text-[11px] uppercase tracking-wider">
                Verlauf
              </TabsTrigger>
              <TabsTrigger value="chat" className="text-[11px] uppercase tracking-wider">
                Chat
              </TabsTrigger>
            </TabsList>
            <TabsContent value="moves" className="mt-3">
              <MoveList pairs={pairs} />
            </TabsContent>
            <TabsContent
              value="chat"
              className="mt-3 h-[420px] rounded-2xl p-3"
              style={{
                backgroundColor: "var(--royale-surface)",
                border: "1px solid var(--royale-border)",
              }}
            >
              {chatHeader}
              <div className="h-[calc(100%-1.75rem)]">
                <ChatPanel messages={data.messages} thinking={aiThinking} onSend={handleChatSend} />
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Mobile / Tablet: gestapelt */}
      <div className="mx-auto max-w-[640px] space-y-4 lg:hidden">
        {opponentPanel}
        <StatusBar
          status={game.status}
          isPlayerTurn={isPlayerTurn}
          aiThinking={aiThinking}
          inCheck={inCheck}
          personality={game.personality}
          strength={game.strength}
          language={game.language}
          opponentMode={game.opponent_mode}
          materialDiff={matDiff}
        />
        <div className="relative">
          <BoardFrame>
            <Board
              fen={fen}
              playerColor={playerColor}
              lastMove={lastMove}
              checkSquare={checkSquare}
              canDrag={isPlayerTurn}
              onMove={handleMove}
              boardId={`board-${gameId}`}
              style={boardStyle}
            />
          </BoardFrame>
          {bubbleNode}
        </div>
        {myPanel}
        <Tabs defaultValue="moves">
          <TabsList
            className="grid w-full grid-cols-2 rounded-md"
            style={{
              backgroundColor: "var(--royale-surface-2)",
              border: "1px solid var(--royale-border)",
            }}
          >
            <TabsTrigger value="moves" className="text-[11px] uppercase tracking-wider">
              Verlauf
            </TabsTrigger>
            <TabsTrigger value="chat" className="text-[11px] uppercase tracking-wider">
              Chat
            </TabsTrigger>
          </TabsList>
          <TabsContent value="moves" className="mt-3">
            <MoveList pairs={pairs} />
          </TabsContent>
          <TabsContent
            value="chat"
            className="mt-3 h-[55vh] rounded-2xl p-3"
            style={{
              backgroundColor: "var(--royale-surface)",
              border: "1px solid var(--royale-border)",
            }}
          >
            {chatHeader}
            <div className="h-[calc(100%-1.75rem)]">
              <ChatPanel messages={data.messages} thinking={aiThinking} onSend={handleChatSend} />
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <GameOverDialog
        open={isOver}
        status={game.status}
        settings={rematchSettings}
        ply={plyCount}
      />
    </div>
  );
}

function IconButton({
  children,
  onClick,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="royale-hover-lift flex h-9 w-9 items-center justify-center rounded-md"
      style={{
        backgroundColor: "var(--royale-surface)",
        border: "1px solid var(--royale-border)",
        color: "var(--royale-text-muted)",
      }}
    >
      {children}
    </button>
  );
}
