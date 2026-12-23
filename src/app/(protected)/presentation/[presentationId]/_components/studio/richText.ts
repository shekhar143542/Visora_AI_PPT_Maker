import type { Paragraph, Run } from "@/lib/deck/types";
import { resolveColor, type Palette } from "@/lib/deck/palette";

/** Conversion between our text runs and the HTML that the browser edits, plus formatting commands. */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const parasToHtml = (paras: Paragraph[], palette: Palette) =>
  (paras.length ? paras : [[]]).map((p) => {
    const inner = p.filter((r) => r.t).map((r) => {
      const deco = [r.u && "underline", r.s && "line-through"].filter(Boolean).join(" ");
      const css = [
        r.b !== undefined && `font-weight:${r.b ? 700 : 400}`, r.i && "font-style:italic",
        deco && `text-decoration:${deco}`, r.c && `color:${resolveColor(r.c, palette)}`,
      ].filter(Boolean).join(";");
      return css ? `<span style="${esc(css)}">${esc(r.t)}</span>` : esc(r.t);
    }).join("");
    return `<div>${inner || "<br>"}</div>`;
  }).join("");

const rgbToHex = (c: string) => {
  const m = c.match(/\d+(\.\d+)?/g);
  if (c.startsWith("#") || !m) return c;
  return "#" + m.slice(0, 3).map((n) => Math.round(+n).toString(16).padStart(2, "0")).join("");
};

export const htmlToParas = (root: HTMLElement, palette: Palette): Paragraph[] => {
  // Keep theme colours as theme colours, so they still follow the theme later.
  const token = (hex: string) => (["accent", "text", "muted"] as const).find((t) => palette[t].toLowerCase() === hex.toLowerCase()) ?? hex;
  const paras: Paragraph[] = [];
  let line: Paragraph | null = null;
  const flush = () => { if (line) paras.push(line); line = null; };
  const push = (run: Run) => {
    line ??= [];
    const prev = line[line.length - 1];
    if (prev && prev.b === run.b && prev.i === run.i && prev.u === run.u && prev.s === run.s && prev.c === run.c) prev.t += run.t;
    else line.push(run);
  };
  const walk = (node: Node, fmt: Omit<Run, "t">) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = (node.textContent ?? "").replace(/\u00a0/g, " ").replace(/\n/g, "");
      if (t) push({ t, ...fmt });
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    const tag = node.tagName;
    if (tag === "BR") {
      line ??= [];
      flush();
      return;
    }
    const f = { ...fmt };
    const st = node.style;
    const weight = st.fontWeight;
    const deco = `${st.textDecoration} ${st.textDecorationLine}`;
    if (tag === "B" || tag === "STRONG") f.b = true;
    if (weight) f.b = weight === "bold" || +weight >= 600;
    if (tag === "I" || tag === "EM" || st.fontStyle === "italic") f.i = true;
    if (st.fontStyle === "normal") delete f.i;
    if (tag === "U" || deco.includes("underline")) f.u = true;
    if (tag === "S" || tag === "STRIKE" || deco.includes("line-through")) f.s = true;
    if (st.color) f.c = token(rgbToHex(st.color));
    const block = tag === "DIV" || tag === "P" || tag === "LI";
    if (block) flush();
    const before = paras.length;
    node.childNodes.forEach((c) => walk(c, f));
    if (block) {
      if (line) flush();
      else if (paras.length === before) paras.push([]);
    }
  };
  root.childNodes.forEach((c) => walk(c, {}));
  flush();
  return paras.length ? paras : [[]];
};

/* The toolbar acts on the last selection inside the editor, even after focus moved to a menu. */
let active: HTMLElement | null = null;
let range: Range | null = null;

export const trackEditor = (root: HTMLElement) => {
  active = root;
  range = null;
  const onSelect = () => {
    const s = window.getSelection();
    if (s?.rangeCount && root.contains(s.anchorNode)) range = s.getRangeAt(0).cloneRange();
  };
  document.addEventListener("selectionchange", onSelect);
  return () => {
    document.removeEventListener("selectionchange", onSelect);
    if (active === root) active = range = null;
  };
};

/** Format the selected characters. Returns false when none are selected. */
export const formatSelection = (command: "bold" | "italic" | "underline" | "strikeThrough" | "foreColor", value?: string) => {
  if (!active || !range || range.collapsed) return false;
  active.focus();
  const s = window.getSelection()!;
  s.removeAllRanges();
  s.addRange(range);
  document.execCommand("styleWithCSS", false, "true");
  document.execCommand(command, false, value);
  return true;
};
