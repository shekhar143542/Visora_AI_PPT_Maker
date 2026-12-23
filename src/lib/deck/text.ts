import type { Paragraph, Run } from "./types";

export const toParas = (text: string): Paragraph[] =>
  text.split(/\r?\n/).map((line) => (line ? [{ t: line }] : []));

export const plainText = (paras: Paragraph[]): string =>
  paras.map((p) => p.map((r) => r.t).join("")).join("\n");

export const isEmptyText = (paras: Paragraph[]) => plainText(paras).trim() === "";

/** AI output sometimes contains **bold** markers. Turn them into real formatting. */
export const markdownToParas = (text: string): Paragraph[] =>
  text.split(/\r?\n/).map((line) =>
    line
      .split(/(\*\*[^*]+\*\*)/)
      .filter(Boolean)
      .map((part): Run => {
        const m = part.match(/^\*\*([^*]+)\*\*$/);
        return m ? { t: m[1], b: true } : { t: part };
      })
  );

const charWidth = (c: string) => {
  if (/[ilj.,:;'|!\s]/.test(c)) return 0.29;
  if (/[tfr]/.test(c)) return 0.38;
  if (/[mwMW@%]/.test(c)) return 0.88;
  if (/[A-Z0-9]/.test(c)) return 0.65;
  // CJK, emoji and other wide scripts
  if (c.charCodeAt(0) > 0x2e80) return 1;
  return 0.57;
};
const measure = (s: string) => Array.from(s).reduce((n, c) => n + charWidth(c), 0);

/** Approximate wrapped line count. Runs without a DOM, so the server can lay out slides too. */
export const countLines = (text: string, size: number, width: number, bold = false) => {
  const max = width / (size * (bold ? 1.04 : 1));
  return text.split("\n").reduce((total, line) => {
    let lines = 1;
    let used = 0;
    for (const word of line.split(" ")) {
      const w = measure(word);
      if (used && used + 0.29 + w > max) {
        lines++;
        used = w;
      } else {
        used += (used ? 0.29 : 0) + w;
      }
      while (used > max) {
        lines++;
        used -= max;
      }
    }
    return total + lines;
  }, 0);
};

export const textHeight = (text: string, size: number, width: number, lineHeight = 1.3, bold = false) =>
  countLines(text, size, width, bold) * size * lineHeight;

/** Largest font size between min and max at which the text fits the box. */
export const fitSize = (
  text: string, w: number, h: number, max: number, min: number, lineHeight = 1.3, bold = false
) => {
  for (let s = max; s > min; s -= 1) {
    if (textHeight(text, s, w, lineHeight, bold) <= h) return s;
  }
  return min;
};
