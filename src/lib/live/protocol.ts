import type { DeckSlide } from "@/lib/deck/types";

/** Messages from the server while a presentation is being made. One JSON object per line. */
export type LiveEvent =
  | { t: "text"; d: string }
  /** Every slide is written. Pictures may still be on their way. */
  | { t: "written" }
  | { t: "image"; slide: number; item?: number; src: string | null }
  | { t: "done"; slides: DeckSlide[] }
  | { t: "error"; message: string };
