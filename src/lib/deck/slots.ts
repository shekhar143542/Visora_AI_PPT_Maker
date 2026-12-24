import { fitSize, isEmptyText, markdownToParas, plainText, textHeight } from "./text";
import { hasText, type DeckElement, type DeckSlide } from "./types";

export type Slot = { id: string; cell?: [number, number]; text: string };

/** Every piece of wording on the slide, or only in the selected objects. */
export const slotsOf = (els: DeckElement[]): Slot[] => els.flatMap((e): Slot[] => {
  if (hasText(e)) return isEmptyText(e.paras) || !/[\p{L}]/u.test(plainText(e.paras)) ? [] : [{ id: e.id, text: e.paras.map((p) => p.map((r) => (r.b && !e.bold && r.t.trim() ? `**${r.t}**` : r.t)).join("")).join("\n") }];
  if (e.type === "table") return e.cells.flatMap((r, i) => r.flatMap((t, k) => (/[\p{L}]/u.test(t) ? [{ id: e.id, cell: [i, k] as [number, number], text: t }] : [])));
  return [];
});

export const applyTexts = (slide: DeckSlide, slots: Slot[], texts: string[]): DeckSlide => ({
  ...slide,
  elements: slide.elements.map((e): DeckElement => {
    const mine = slots.map((s, i) => ({ s, t: texts[i] })).filter(({ s }) => s.id === e.id);
    if (!mine.length) return e;
    if (e.type === "table") {
      const cells = e.cells.map((r) => [...r]);
      mine.forEach(({ s, t }) => { cells[s.cell![0]][s.cell![1]] = t; });
      return { ...e, cells };
    }
    if (!hasText(e)) return e;
    const paras = markdownToParas(mine[0].t);
    const plain = plainText(paras);
    const w = e.w - (e.list && e.list !== "none" ? e.size * 1.5 : 0) - (e.type === "shape" ? 24 : 0);
    // Longer wording must still fit its box.
    const size = textHeight(plain, e.size, w, e.lineHeight, e.bold) > e.h + 4 ? fitSize(plain, w, e.h, e.size, Math.min(e.size, 11), e.lineHeight, e.bold) : e.size;
    return { ...e, paras, size };
  }),
});
