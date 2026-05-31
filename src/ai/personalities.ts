/**
 * AI opponent personality definitions.
 * Zero chess or React dependencies.
 */

export type Personality = "coach" | "buddy" | "grandmaster" | "sarcastic";
export type Strength = "beginner" | "club" | "strong";
export type Language = "de" | "en";

export const PERSONALITY_LABELS: Record<Personality, string> = {
  coach: "Freundlicher Coach",
  buddy: "Lockerer Kumpel",
  grandmaster: "Arroganter Großmeister",
  sarcastic: "Sarkastischer Kommentator",
};

export const STRENGTH_LABELS: Record<Strength, string> = {
  beginner: "Anfänger",
  club: "Klubspieler",
  strong: "Stark",
};
