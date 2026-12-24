import { deckForCritic } from "@/actions/critic";
import { toDeck } from "@/lib/deck/legacy";
import { themeByName } from "@/lib/deck/themes";
import type { SlideInfo } from "@/lib/rehearsal/types";
import { readDeckFile } from "./open";
import { dataOf, lookTheme, ownNotes, sourceOf, type Subject } from "./repair";
import { MAX_SLIDES } from "./types";

/** A presentation file, read in the browser. */
export const fileSubject = async (file: File, progress?: (done: number, total: number) => void): Promise<Subject> => {
  const { deck, ext } = await readDeckFile(file, progress);
  return { title: deck.title, slides: deck.slides, sources: deck.sources, look: deck.look, kind: ext, theme: lookTheme(deck.look) };
};

/** One of the user's own Visora presentations. */
export const ownSubject = async (id: string, verb: string): Promise<Subject> => {
  const p = await deckForCritic(id);
  if (p.error) throw new Error(p.error);
  const slides = toDeck(p.slides);
  if (slides.length > MAX_SLIDES) throw new Error(`This presentation has ${slides.length} slides. You can ${verb} up to ${MAX_SLIDES}.`);
  return { title: p.title!, slides, kind: "own", theme: themeByName(p.themeName) };
};

/** What every slide says, in words. */
export const slideInfo = (subject: Subject): SlideInfo[] => subject.slides.map((s, i) => ({
  n: i + 1, title: s.slideName || `Slide ${i + 1}`, notes: ownNotes(s.notes),
  text: [...sourceOf(s, subject).texts.map((t) => t.text), dataOf(s)].filter(Boolean).join("\n").slice(0, 2500),
}));
