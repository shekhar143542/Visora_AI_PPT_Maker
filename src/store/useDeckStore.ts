import { create } from "zustand";
import { v4 as uuid } from "uuid";
import type { DeckElement, DeckSlide } from "@/lib/deck/types";
import { SLIDE_H, SLIDE_W } from "@/lib/deck/types";

/** Editor state for the open presentation. Not persisted: the database is the source of truth. */

interface Snapshot { slides: DeckSlide[]; current: number }
/** Plain Partial<DeckElement> would drop the fields that only some element types have. */
export type ElementPatch = Record<string, unknown>;
type Edge = "left" | "center" | "right" | "top" | "middle" | "bottom";

interface DeckState {
  slides: DeckSlide[];
  current: number;
  selected: string[];
  /** Element whose text is being edited in place. */
  editing: string | null;
  clipboard: DeckElement[];
  past: Snapshot[];
  future: Snapshot[];
  /** Bumped on every change to the slides. Autosave compares it with the last saved value. */
  revision: number;
  /** Changes whenever another presentation is loaded, so a late save can never hit the wrong one. */
  session: number;

  load: (slides: DeckSlide[]) => void;
  goTo: (index: number) => void;
  select: (ids: string[]) => void;
  setEditing: (id: string | null) => void;

  /** Remember the present for undo. Repeated calls with one key soon after each other count once. */
  checkpoint: (key?: string) => void;
  undo: () => void;
  redo: () => void;

  patchElements: (ids: string[], patch: ElementPatch | ((el: DeckElement) => ElementPatch), key?: string | false) => void;
  addElements: (els: DeckElement[]) => void;
  removeSelected: () => void;
  copy: () => void;
  paste: () => void;
  duplicateSelected: () => void;
  arrange: (to: "front" | "back" | "forward" | "backward") => void;
  align: (edge: Edge) => void;
  distribute: (axis: "x" | "y") => void;
  group: () => void;
  ungroup: () => void;
  /** Format painter: remembers how the selected element looks. */
  styleClip: ElementPatch | null;
  copyStyle: () => void;
  clearStyle: () => void;
  pasteStyle: (ids: string[]) => void;
  /** Returns how many matches were replaced across all slides. */
  replaceText: (find: string, to: string, matchCase: boolean) => number;
  replaceSlide: (index: number, slide: DeckSlide) => void;

  patchSlide: (index: number, patch: Partial<DeckSlide>, key?: string) => void;
  patchAllSlides: (patch: Partial<DeckSlide>) => void;
  insertSlide: (slide: DeckSlide, at?: number) => void;
  duplicateSlide: (index: number) => void;
  removeSlide: (index: number) => void;
  moveSlide: (from: number, to: number) => void;
}

const LIMIT = 100;
let lastKey: string | undefined;
let lastTime = 0;

const renumber = (slides: DeckSlide[]) => slides.map((s, i) => (s.slideOrder === i ? s : { ...s, slideOrder: i }));
const fresh = (els: DeckElement[], offset = 0): DeckElement[] =>
{
  const groups = new Map<string, string>();
  const regroup = (g?: string) => {
    if (!g) return undefined;
    if (!groups.has(g)) groups.set(g, uuid());
    return groups.get(g);
  };
  return structuredClone(els).map((e) => ({ ...e, id: uuid(), x: e.x + offset, y: e.y + offset, locked: false, group: regroup(e.group) }));
};

/** Selecting one member of a group selects all of it. */
export const expandGroups = (els: DeckElement[], ids: string[]): string[] => {
  const groups = new Set(els.filter((e) => ids.includes(e.id) && e.group).map((e) => e.group));
  return groups.size ? els.filter((e) => ids.includes(e.id) || (e.group && groups.has(e.group))).map((e) => e.id) : ids;
};

/** The parts of an element that are its look rather than its content. */
const LOOK = ["size", "font", "color", "bold", "italic", "underline", "strike", "align", "valign", "lineHeight", "fill", "stroke", "strokeWidth", "radius", "opacity", "shadow", "filter", "animation"];

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const useDeckStore = create<DeckState>((set, get) => {
  const editSlide = (fn: (els: DeckElement[]) => DeckElement[]) =>
    set((s) => ({
      slides: s.slides.map((sl, i) => (i === s.current ? { ...sl, elements: fn(sl.elements) } : sl)),
      revision: s.revision + 1,
    }));
  const chosen = () => {
    const { slides, current, selected } = get();
    return (slides[current]?.elements ?? []).filter((e) => selected.includes(e.id));
  };
  const travel = (from: "past" | "future", to: "past" | "future") => {
    const s = get();
    const snap = s[from][s[from].length - 1];
    if (!snap) return;
    lastKey = undefined;
    set({
      ...snap,
      [from]: s[from].slice(0, -1),
      [to]: [...s[to], { slides: s.slides, current: s.current }],
      selected: [], editing: null, revision: s.revision + 1,
    } as Partial<DeckState>);
  };

  return {
    slides: [], current: 0, selected: [], editing: null, clipboard: [], styleClip: null, past: [], future: [], revision: 0, session: 0,

    load: (slides) => {
      lastKey = undefined;
      set((s) => ({ slides, current: 0, selected: [], editing: null, past: [], future: [], revision: 0, session: s.session + 1 }));
    },
    goTo: (index) => set((s) => ({ current: Math.max(0, Math.min(index, s.slides.length - 1)), selected: [], editing: null })),
    select: (selected) => set((s) => ({ selected, editing: s.editing && selected.includes(s.editing) ? s.editing : null })),
    setEditing: (editing) => set(editing ? { editing, selected: [editing] } : { editing }),

    checkpoint: (key) => {
      const now = Date.now();
      const repeat = key !== undefined && key === lastKey && now - lastTime < 900;
      lastKey = key;
      lastTime = now;
      if (repeat) return;
      set((s) => ({ past: [...s.past.slice(1 - LIMIT), { slides: s.slides, current: s.current }], future: [] }));
    },
    undo: () => travel("past", "future"),
    redo: () => travel("future", "past"),

    patchElements: (ids, patch, key) => {
      if (key !== false) get().checkpoint(key);
      editSlide((els) => els.map((e) =>
        ids.includes(e.id) ? ({ ...e, ...(typeof patch === "function" ? patch(e) : patch) } as DeckElement) : e));
    },
    addElements: (els) => {
      get().checkpoint();
      editSlide((old) => [...old, ...els]);
      set({ selected: els.map((e) => e.id), editing: null });
    },
    removeSelected: () => {
      const ids = chosen().filter((e) => !e.locked).map((e) => e.id);
      if (!ids.length) return;
      get().checkpoint();
      editSlide((els) => els.filter((e) => !ids.includes(e.id)));
      set({ selected: [], editing: null });
    },
    copy: () => {
      const els = chosen();
      if (els.length) set({ clipboard: structuredClone(els) });
    },
    paste: () => {
      const { clipboard, slides, current } = get();
      if (!clipboard.length || !slides[current]) return;
      // Pasting onto another slide keeps the position; on the same slide it is nudged.
      const same = slides[current].elements.some((e) => clipboard.some((c) => c.x === e.x && c.y === e.y && c.type === e.type));
      const els = fresh(clipboard, same ? 24 : 0);
      get().addElements(els);
      set({ clipboard: structuredClone(els) });
    },
    duplicateSelected: () => {
      const els = chosen();
      if (els.length) get().addElements(fresh(els, 24));
    },
    arrange: (to) => {
      const ids = chosen().map((e) => e.id);
      if (!ids.length) return;
      get().checkpoint();
      editSlide((els) => {
        const mine = els.filter((e) => ids.includes(e.id));
        const rest = els.filter((e) => !ids.includes(e.id));
        if (to === "front") return [...rest, ...mine];
        if (to === "back") return [...mine, ...rest];
        const out = [...els];
        const step = to === "forward" ? 1 : -1;
        const order = step > 0 ? [...mine].reverse() : mine;
        order.forEach((e) => {
          const i = out.indexOf(e);
          const j = i + step;
          if (j < 0 || j >= out.length || ids.includes(out[j].id)) return;
          [out[i], out[j]] = [out[j], out[i]];
        });
        return out;
      });
    },
    align: (edge) => {
      const els = chosen().filter((e) => !e.locked);
      if (!els.length) return;
      // One element aligns to the slide, several align to each other.
      const one = els.length === 1;
      const l = one ? 0 : Math.min(...els.map((e) => e.x));
      const t = one ? 0 : Math.min(...els.map((e) => e.y));
      const r = one ? SLIDE_W : Math.max(...els.map((e) => e.x + e.w));
      const b = one ? SLIDE_H : Math.max(...els.map((e) => e.y + e.h));
      get().patchElements(els.map((e) => e.id), (e) => {
        switch (edge) {
          case "left": return { x: l };
          case "center": return { x: (l + r - e.w) / 2 };
          case "right": return { x: r - e.w };
          case "top": return { y: t };
          case "middle": return { y: (t + b - e.h) / 2 };
          default: return { y: b - e.h };
        }
      });
    },
    distribute: (axis) => {
      const size = axis === "x" ? "w" : "h";
      const els = chosen().filter((e) => !e.locked).sort((a, b) => a[axis] - b[axis]);
      if (els.length < 3) return;
      const last = els[els.length - 1];
      const room = last[axis] + last[size] - els[0][axis] - els.reduce((n, e) => n + e[size], 0);
      const gap = room / (els.length - 1);
      const at = new Map<string, number>();
      let p = els[0][axis];
      els.forEach((e) => { at.set(e.id, p); p += e[size] + gap; });
      get().patchElements(els.map((e) => e.id), (e) => ({ [axis]: at.get(e.id) }));
    },

    group: () => {
      const els = chosen();
      if (els.length < 2) return;
      const id = uuid();
      get().patchElements(els.map((e) => e.id), { group: id });
    },
    ungroup: () => {
      const els = chosen().filter((e) => e.group);
      if (els.length) get().patchElements(els.map((e) => e.id), { group: undefined });
    },
    copyStyle: () => {
      const el = chosen()[0] as unknown as Record<string, unknown> | undefined;
      if (el) set({ styleClip: Object.fromEntries(LOOK.filter((k) => k in el).map((k) => [k, el[k]])) });
    },
    clearStyle: () => set({ styleClip: null }),
    pasteStyle: (ids) => {
      const { styleClip } = get();
      // Only touch what the target has, so a text box never gets a chart's settings.
      const allowed: Record<DeckElement["type"], (k: string) => boolean> = {
        text: (k) => !["fill", "stroke", "strokeWidth", "radius", "filter"].includes(k),
        shape: (k) => k !== "filter",
        image: (k) => ["radius", "opacity", "shadow", "filter", "animation"].includes(k),
        video: (k) => ["radius", "opacity", "animation"].includes(k),
        icon: (k) => ["color", "opacity", "animation"].includes(k),
        table: (k) => ["size", "opacity", "animation"].includes(k),
        chart: (k) => ["opacity", "animation"].includes(k),
      };
      if (styleClip) get().patchElements(ids, (e) => Object.fromEntries(Object.entries(styleClip).filter(([k]) => allowed[e.type](k))));
    },
    replaceText: (find, to, matchCase) => {
      if (!find) return 0;
      const re = new RegExp(escapeRegExp(find), matchCase ? "g" : "gi");
      let count = 0;
      const swap = (t: string) => t.replace(re, () => { count++; return to; });
      const slides = get().slides.map((s) => ({
        ...s,
        notes: s.notes && swap(s.notes),
        elements: s.elements.map((e): DeckElement => {
          if (e.type === "text" || e.type === "shape") return { ...e, paras: e.paras.map((p) => p.map((r) => ({ ...r, t: swap(r.t) }))) };
          if (e.type === "table") return { ...e, cells: e.cells.map((r) => r.map(swap)) };
          return e;
        }),
      }));
      if (count) {
        get().checkpoint();
        set((s) => ({ slides, editing: null, revision: s.revision + 1 }));
      }
      return count;
    },
    replaceSlide: (index, slide) => {
      get().checkpoint();
      set((s) => ({ slides: s.slides.map((x, i) => (i === index ? slide : x)), selected: [], editing: null, revision: s.revision + 1 }));
    },

    patchSlide: (index, patch, key) => {
      get().checkpoint(key);
      set((s) => ({ slides: s.slides.map((sl, i) => (i === index ? { ...sl, ...patch } : sl)), revision: s.revision + 1 }));
    },
    patchAllSlides: (patch) => {
      get().checkpoint();
      set((s) => ({ slides: s.slides.map((sl) => ({ ...sl, ...patch })), revision: s.revision + 1 }));
    },
    insertSlide: (slide, at) => {
      get().checkpoint();
      set((s) => {
        const i = at ?? s.current + 1;
        const slides = [...s.slides];
        slides.splice(i, 0, slide);
        return { slides: renumber(slides), current: Math.min(i, slides.length - 1), selected: [], editing: null, revision: s.revision + 1 };
      });
    },
    duplicateSlide: (index) => {
      const src = get().slides[index];
      if (src) get().insertSlide({ ...structuredClone(src), id: uuid(), elements: fresh(src.elements) }, index + 1);
    },
    removeSlide: (index) => {
      if (get().slides.length <= 1) return;
      get().checkpoint();
      set((s) => {
        const slides = renumber(s.slides.filter((_, i) => i !== index));
        const current = s.current > index || s.current >= slides.length ? s.current - 1 : s.current;
        return { slides, current: Math.max(0, current), selected: [], editing: null, revision: s.revision + 1 };
      });
    },
    moveSlide: (from, to) => {
      if (from === to || to < 0 || to >= get().slides.length) return;
      get().checkpoint();
      set((s) => {
        const slides = [...s.slides];
        const active = s.slides[s.current]?.id;
        const [m] = slides.splice(from, 1);
        slides.splice(to, 0, m);
        return { slides: renumber(slides), current: slides.findIndex((x) => x.id === active), revision: s.revision + 1 };
      });
    },
  };
});
