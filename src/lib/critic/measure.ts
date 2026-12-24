import { isEmptyText, plainText } from "@/lib/deck/text";
import { hasText, SLIDE_H, type DeckSlide, type ShapeElement, type TextElement } from "@/lib/deck/types";
import type { Finding } from "./types";

export type Wording = TextElement | ShapeElement;
export const textsOf = (slide: DeckSlide): Wording[] => slide.elements.filter((e): e is Wording => hasText(e) && !e.locked && !isEmptyText(e.paras));

export const titleOf = (slide: DeckSlide): Wording | null => {
  const texts = textsOf(slide);
  const tagged = texts.find((e) => e.role === "title") ?? texts.find((e) => e.role === "quote");
  if (tagged) return tagged;
  if (texts.some((e) => e.role)) return null;
  // No tags: a title is clearly bigger than the rest and stands in the upper part.
  const [big, next] = [...texts].sort((a, b) => b.size - a.size || a.y - b.y);
  return big && big.y < SLIDE_H * 0.55 && plainText(big.paras).length < 160 && (!next || big.size > next.size * 1.12) ? big : null;
};

/** Pages and presentations start at 100 and lose points for what was found. */
export const slideScore = (f: Finding[]) => Math.max(0, 100 - f.reduce((n, x) => n + (x.level === "major" ? 24 : 8), 0));
export const deckScore = (slideIds: string[], findings: Finding[]) => {
  if (!slideIds.length) return 0;
  const each = slideIds.reduce((n, id) => n + slideScore(findings.filter((f) => f.slide === id)), 0) / slideIds.length;
  return Math.round(Math.max(0, each - findings.filter((f) => !f.slide).reduce((n, f) => n + (f.level === "major" ? 10 : 4), 0)));
};
