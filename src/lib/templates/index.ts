import type { DeckSlide } from "@/lib/deck/types";
import { buildSlide } from "@/lib/deck/layouts";
import { CATEGORIES, TEMPLATES, type Category, type Template } from "./catalog";

export { CATEGORIES, TEMPLATES };
export type { Category, Template };

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id);

const decks = new Map<string, DeckSlide[]>();
/** Slides for looking at. Shared, so never change them: use freshDeck for a copy to edit. */
export const templateDeck = (t: Template): DeckSlide[] => {
  let d = decks.get(t.id);
  if (!d) decks.set(t.id, (d = t.slides.map(buildSlide)));
  return d;
};
export const freshDeck = (t: Template): DeckSlide[] => t.slides.map(buildSlide);

export const searchTemplates = (query: string, list: Template[] = TEMPLATES): Template[] => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list.filter((t) => {
    const text = `${t.name} ${t.category} ${t.description} ${t.bestFor} ${t.words}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
};
