/** Sound is kept as 16 kHz mono, which is all that speech needs. */
export const RATE = 16_000;
export const MAX_MINUTES = 30;
/** A silence this long feels like the speaker is lost. */
export const LONG_PAUSE = 3;

export interface Mark { slide: number; at: number }
export interface Recording { pcm: Int16Array; marks: Mark[] }
export interface Pause { slide: number; at: number; seconds: number }

/** What can be measured from the sound alone. */
export interface SlideSound { slide: number; seconds: number; voiced: number; talking: number; parts: [number, number][] }
export interface Sound { seconds: number; voiced: number; slides: SlideSound[]; pauses: Pause[] }

export type Explained = "full" | "partly" | "little" | "skipped";
export interface SlideCoach { n: number; explained: Explained; clarity: number; note: string; missed: string }
export interface Advice { title: string; how: string; slide?: number }
export interface Coach {
  slides: SlideCoach[];
  opening: { verdict: "strong" | "fine" | "weak"; note: string };
  ending: { verdict: "strong" | "fine" | "weak" | "missing"; note: string };
  strengths: string[];
  advice: Advice[];
  questions: { question: string; hint: string }[];
}

export interface SlideInfo { n: number; title: string; text: string; notes: string }
export interface SlideReport extends SlideInfo {
  seconds: number;
  /** Exactly what was said, with [[fillers]] marked. */
  transcript: string;
  words: number;
  wpm: number | null;
  fillers: number;
  /** Share of the spoken words that are read from the slide, 0 to 1. */
  reading: number;
  coach?: SlideCoach;
}
export type Pace = "slow" | "good" | "fast";
export interface Part { id: string; label: string; score: number; weight: number; detail: string }
export interface Report {
  score: number;
  parts: Part[];
  seconds: number;
  target?: number;
  words: number;
  wpm: number | null;
  pace: Pace | null;
  range: [number, number];
  fillers: { word: string; count: number }[];
  fillerCount: number;
  pauses: Pause[];
  slides: SlideReport[];
  totalSlides: number;
  coach: Coach;
  advice: Advice[];
}
