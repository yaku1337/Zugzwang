import { useEffect, useRef } from "react";
import type { EngineEval, EngineOptions } from "@/engine/types";
import { smartFallbackUci } from "@/engine/fallback";

// Re-export types & helpers so consumers don't need to import from engine directly
export type { EngineEval, EngineOptions } from "@/engine/types";
export { strengthToStockfish } from "@/engine/strength";

// Single-file stockfish.js v10 (asm.js fallback, no .wasm sidecar required).
// The `stockfish.js` npm package ships a browser-ready single file.
// Served via unpkg because jsdelivr 404s on this path.
const STOCKFISH_CDN = "https://unpkg.com/stockfish.js@10.0.2/stockfish.js";
const STOCKFISH_TIMEOUT_MS = 5000;

type Pending = {
  resolve: (result: { uci: string; eval?: EngineEval }) => void;
  reject: (err: Error) => void;
};

/**
 * Client-only Stockfish worker wrapped in a React hook.
 * Lazy-creates the worker on first call, keeps it alive across moves,
 * terminates on unmount.
 *
 * Returns `getBestMove(fen, opts)` → `{ uci: string, eval?: EngineEval }`.
 * Falls back to `smartFallbackUci()` if Stockfish fails to load or crashes.
 */
export function useStockfish() {
  const workerRef = useRef<Worker | null>(null);
  const readyRef = useRef<Promise<void> | null>(null);
  const pendingRef = useRef<Pending | null>(null);
  const lastEvalRef = useRef<EngineEval | undefined>(undefined);
  const failedRef = useRef(false);

  useEffect(() => {
    return () => {
      try {
        workerRef.current?.terminate();
      } catch {
        /* noop */
      }
      workerRef.current = null;
      readyRef.current = null;
      pendingRef.current = null;
      lastEvalRef.current = undefined;
      failedRef.current = false;
    };
  }, []);

  function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
    return Promise.race([
      promise,
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error(`${label} (Timeout nach ${ms} ms)`)), ms),
      ),
    ]);
  }

  function ensureWorker(): Promise<void> {
    if (typeof window === "undefined") {
      return Promise.reject(new Error("Stockfish kann nur im Browser laufen"));
    }
    if (failedRef.current) {
      return Promise.reject(new Error("Stockfish zuvor fehlgeschlagen"));
    }
    if (workerRef.current && readyRef.current) return readyRef.current;

    const loader = `importScripts(${JSON.stringify(STOCKFISH_CDN)});`;
    const blob = new Blob([loader], { type: "application/javascript" });
    const worker = new Worker(URL.createObjectURL(blob));
    workerRef.current = worker;

    worker.onmessage = (ev: MessageEvent) => {
      const line = typeof ev.data === "string" ? ev.data : String(ev.data);
      if (line.startsWith("info") && line.includes(" score ")) {
        const cpMatch = line.match(/score cp (-?\d+)/);
        const mateMatch = line.match(/score mate (-?\d+)/);
        if (cpMatch) {
          lastEvalRef.current = { type: "cp", value: parseInt(cpMatch[1], 10) };
        } else if (mateMatch) {
          lastEvalRef.current = { type: "mate", value: parseInt(mateMatch[1], 10) };
        }
      }
      if (line.startsWith("bestmove")) {
        const parts = line.split(/\s+/);
        const uci = parts[1] ?? "";
        const p = pendingRef.current;
        const ev = lastEvalRef.current;
        pendingRef.current = null;
        lastEvalRef.current = undefined;
        if (p) {
          if (!uci || uci === "(none)") p.reject(new Error("Engine fand keinen Zug"));
          else p.resolve({ uci, eval: ev });
        }
      }
    };
    worker.onerror = (ev) => {
      failedRef.current = true;
      const p = pendingRef.current;
      pendingRef.current = null;
      p?.reject(new Error(ev.message || "Stockfish-Fehler"));
    };

    readyRef.current = new Promise<void>((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        failedRef.current = true;
        reject(new Error("Stockfish-Worker startete nicht (Timeout)"));
      }, STOCKFISH_TIMEOUT_MS);

      const onMsg = (ev: MessageEvent) => {
        const line = typeof ev.data === "string" ? ev.data : String(ev.data);
        if (line.includes("uciok")) {
          worker.removeEventListener("message", onMsg);
          worker.postMessage("isready");
          const onReady = (ev2: MessageEvent) => {
            const l = typeof ev2.data === "string" ? ev2.data : String(ev2.data);
            if (l.includes("readyok")) {
              clearTimeout(timeoutId);
              worker.removeEventListener("message", onReady);
              resolve();
            }
          };
          worker.addEventListener("message", onReady);
        }
      };
      worker.addEventListener("message", onMsg);
      worker.postMessage("uci");
    });

    return readyRef.current;
  }

  async function getBestMove(
    fen: string,
    opts: EngineOptions,
  ): Promise<{ uci: string; eval?: EngineEval }> {
    try {
      await withTimeout(ensureWorker(), STOCKFISH_TIMEOUT_MS, "Stockfish-Start");
    } catch (err) {
      console.warn("[useStockfish] Engine nicht verfügbar, verwende Fallback-KI:", err);
      const fallback = smartFallbackUci(fen, opts.skill);
      if (!fallback) throw new Error("Keine legalen Züge verfügbar");
      return { uci: fallback };
    }

    const worker = workerRef.current;
    if (!worker) {
      console.warn("[useStockfish] Worker fehlt, verwende Fallback-KI");
      const fallback = smartFallbackUci(fen, opts.skill);
      if (!fallback) throw new Error("Keine legalen Züge verfügbar");
      return { uci: fallback };
    }

    if (pendingRef.current) {
      pendingRef.current.reject(new Error("Vom nächsten Zug verdrängt"));
      pendingRef.current = null;
    }

    return withTimeout(
      new Promise<{ uci: string; eval?: EngineEval }>((resolve, reject) => {
        pendingRef.current = { resolve, reject };
        worker.postMessage(`setoption name Skill Level value ${opts.skill}`);
        worker.postMessage(`position fen ${fen}`);
        worker.postMessage(`go movetime ${opts.movetimeMs}`);
      }),
      STOCKFISH_TIMEOUT_MS * 2,
      "Stockfish-Berechnung",
    );
  }

  return { getBestMove };
}
