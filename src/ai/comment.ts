import { generateText } from "ai";
import type { EngineEval } from "@/engine/types";
import { formatEvalForPrompt } from "@/engine/eval";
import { createLovableAiGatewayProvider, getLovableApiKeyOrThrow } from "@/lib/ai-gateway.server";
import { getMockAiReply } from "@/lib/mock-data";
import type { ModelId } from "@/lib/ai-models";
import type { Personality } from "./personalities";

const USE_MOCK = process.env.SUPABASE_USE_MOCK === "1";

export type CommentContext =
  | { kind: "blunder"; matLoss?: number; engineEval?: EngineEval }
  | { kind: "check"; engineEval?: EngineEval }
  | { kind: "endgame"; engineEval?: EngineEval }
  | { kind: "casual"; engineEval?: EngineEval };

/**
 * Generates an AI personality comment for the last move.
 * In mock mode returns static replies without calling the API.
 */
export async function llmComment(
  fen: string,
  history: string[],
  lastMoveSan: string,
  systemPrompt: string,
  modelId: ModelId,
  context: CommentContext,
  personality?: Personality,
): Promise<string> {
  if (USE_MOCK && personality) {
    return getMockAiReply(personality);
  }

  const key = getLovableApiKeyOrThrow();
  const gateway = createLovableAiGatewayProvider(key);
  const model = gateway(modelId);

  const evalLine = context.engineEval ? formatEvalForPrompt(context.engineEval) : "";

  // Dynamic reaction variants based on context
  let reactionPrompt = "";
  if (context.kind === "blunder") {
    reactionPrompt = `DYNAMISCHE REAKTION — BLUNDER:
Der Gegner hat gerade einen fatalen Fehler gemacht (~${context.matLoss ?? "?"} Material verloren). ${evalLine}
Wähle EINE der folgenden Varianten (rotiere, wiederhole nie dieselbe in direkter Folge):
A) Arrogant: "[lacht leise] Danke für das Geschenk. Ich dachte schon, du wolltest es mir heute schwer machen."
B) Mitleid vortäuschen: "Autsch. [seufzt tief] Kannst du diesen Zug noch rückgängig machen oder ist dir dein Stolz dafür im Weg?"
C) Zuschauer-Modus: "Hoffentlich sieht keiner zu. Das war... mutig. Und extrem falsch."
D) Gelangweilt: "[gähnt] Na endlich. Ich hatte schon Angst, du wärst tatsächlich gut."

Generiere jetzt einen FRISCHEN, NOCH NICHT VERWENDETEN Spruch im selben Stil — nicht die Beispiele kopieren. 1-2 Sätze.`;
  } else if (context.kind === "check") {
    reactionPrompt = `DYNAMISCHE REAKTION — SCHACH:
Du hast den Gegner in Schach gesetzt. ${evalLine}
Wähle EINE Variante:
A) Dominant: "[höhnisch] Aufstehen, bitte. Der König hat Besuch."
B) Kalkuliert: "[kichert] Das war nur der Anfang. Willst du schon aufgeben?"
C) Schockiert: "[räuspert sich] Oh — du lebst noch? Beeindruckend."

Generiere einen NEUEN Spruch im selben Stil. 1-2 Sätze.`;
  } else if (context.kind === "endgame") {
    reactionPrompt = `DYNAMISCHE REAKTION — ENDE DER PARTIE:
Die Partie ist zu Ende. ${evalLine}
Kommentiere das Ergebnis passend: bei Sieg arrogant, bei Niederlage ironisch enttäuscht, bei Remis höhnisch. 1-2 Sätze.`;
  } else {
    // Casual — detect if it's a good move or neutral
    const isGoodMove = context.engineEval
      ? context.engineEval.type === "cp"
        ? context.engineEval.value < -100
        : context.engineEval.value < 0
      : false;
    if (isGoodMove) {
      reactionPrompt = `DYNAMISCHE REAKTION — GUTER GEGNER-ZUG:
Der Spieler hat einen überraschend guten Zug gemacht. ${evalLine}
Wähle EINE Variante (herunterspielend oder ironisch):
A) Herunterspielen: "Süß. Du hast den offensichtlichsten Zug auf dem Brett gefunden. [kichert] Willst du jetzt einen Orden?"
B) Verschwörung: "Hörst du auch dieses Summen? Hast du etwa einen Vibrations-Empfänger im Schuh?"
C) Gelangweilt: "[gähnt] Ein blindes Huhn findet wohl auch mal ein Korn. Weiter im Text."

Generiere einen NEUEN Spruch im selben Stil. 1-2 Sätze.`;
    } else {
      reactionPrompt = `DYNAMISCHE REAKTION — NORMALER ZUG:
${evalLine}
Ein Standard-Zug, nichts Spektakuläres. Kommentiere kurz, trocken, maximal 1 Satz. Wenn möglich mit einem Audio-Marker.`;
    }
  }

  const { text } = await generateText({
    model,
    system: systemPrompt,
    prompt: [
      `Aktuelle Stellung nach deinem Zug (FEN): ${fen}`,
      `Verlauf (SAN): ${history.join(" ")}`,
      `Du hast soeben "${lastMoveSan}" gespielt.`,
      reactionPrompt,
    ].join("\n\n"),
  });

  return text.trim();
}
