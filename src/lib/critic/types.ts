import type { DeckSlide } from "@/lib/deck/types";

/** The longest presentation the Critic reads. */
export const MAX_SLIDES = 60;

/** The questions every presentation is judged by, in the order they are shown. */
export const CHECKS = [
  { id: "crowded", label: "Room to breathe", asks: "Is any slide overcrowded?" },
  { id: "title", label: "Meaningful titles", asks: "Is every title clear and complete?" },
  { id: "colours", label: "Easy to read", asks: "Are the colours consistent and readable?" },
  { id: "idea", label: "One clear idea", asks: "Does each slide make one point?" },
  { id: "images", label: "Useful images", asks: "Are the pictures relevant and clear?" },
  { id: "facts", label: "Supported facts", asks: "Are the claims correct and backed up?" },
  { id: "language", label: "Correct writing", asks: "Is there any spelling or grammar mistake?" },
  { id: "flow", label: "Logical flow", asks: "Does the order tell a story?" },
] as const;
export type CheckId = (typeof CHECKS)[number]["id"];

/** A place on the 1280 x 720 slide. */
export interface Spot { x: number; y: number; w: number; h: number }
export interface Correction { wrong: string; right: string }

export interface Finding {
  id: string;
  /** Missing for a problem of the whole presentation. */
  slide?: string;
  check: CheckId;
  level: "major" | "minor";
  problem: string;
  /** What it does to the audience. */
  why?: string;
  advice: string;
  /** Some things only the author can settle, such as where a figure comes from. */
  fix: "auto" | "you";
  /** Where on the slide it is. */
  spots?: Spot[];
  /** Spelling and grammar, word for word. */
  corrections?: Correction[];
}

/** The colours and fonts of an uploaded file. */
export interface Look { bg: string; text: string; accent: string; heading: string; body: string }

export interface SourceText extends Spot { id: string; text: string; size: number }
export interface SourceImage extends Spot { id: string; src: string }
/** What is on a slide, apart from how it looks. */
export interface Source { texts: SourceText[]; images: SourceImage[] }

export interface ReadDeck {
  title: string;
  slides: DeckSlide[];
  look: Look;
  /** Pictures or charts in a format that could not be read. */
  unread: number;
  /** Only for PDFs: the slides are pictures of the pages, and this is what is on them. */
  sources?: Record<string, Source>;
}

/** What the AI thinks a picture is for. Decoration is not carried over to a new design. */
export interface PictureNote { id: string; keep: boolean; diagram: boolean; caption: string; /** Much wider than high. */ wide?: boolean; /** Set when the picture has nothing to do with the slide: a photo that would. */ replaceWith?: string }

export interface SlideDigest {
  id: string; n: number; total: number; texts: SourceText[]; images: (Spot & { id: string })[];
  /** Tables and charts in words. */
  data: string; notes: string; shot?: string;
}
export interface SlideReview { findings: Finding[]; pictures: PictureNote[] }
export interface FlowResult { findings: Finding[]; order?: string[] }

export type FixRequest = { deck: string; problems: string[]; shot?: string; about: string } & (
  | { kind: "redesign"; n: number; total: number; outline: string[]; texts: string[]; pictures: PictureNote[]; chart?: unknown; table?: unknown; split: boolean }
  | { kind: "texts"; texts: string[]; title?: number }
  | { kind: "picture"; prompt: string; portrait: boolean });
