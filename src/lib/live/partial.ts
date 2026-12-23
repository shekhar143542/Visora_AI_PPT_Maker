/** Marks the point the AI has reached inside a text. A private character that never occurs in real writing. */
export const MARK = "\uE000";

/**
 * Reads JSON that is still being written. A text that is cut off is returned so far, ending in MARK.
 * Half a number or key is left out. Objects and arrays that are not closed yet are listed in `open`.
 */
export const parsePartial = (src: string): { value: unknown; open: Set<object> } => {
  let i = 0;
  const open = new Set<object>();
  const end = Symbol("end");
  type Got = unknown | typeof end;
  const space = () => { while (i < src.length && /\s/.test(src[i])) i++; };

  const text = (): { s: string; done: boolean } => {
    let s = "";
    i++;
    while (i < src.length) {
      const c = src[i++];
      if (c === '"') return { s, done: true };
      if (c !== "\\") { s += c; continue; }
      const n = src[i++];
      if (n === undefined) break;
      if (n === "u") {
        const hex = src.slice(i, i + 4);
        if (hex.length < 4) { i = src.length; break; }
        s += String.fromCharCode(parseInt(hex, 16));
        i += 4;
      } else s += ({ n: "\n", t: "\t", r: "", b: "", f: "" } as Record<string, string>)[n] ?? n;
    }
    return { s, done: false };
  };

  const value = (): Got => {
    space();
    const c = src[i];
    if (c === undefined) return end;
    if (c === '"') { const { s, done } = text(); return done ? s : s + MARK; }
    if (c === "[") {
      const out: unknown[] = [];
      open.add(out);
      i++;
      for (;;) {
        space();
        if (src[i] === undefined) return out;
        if (src[i] === "]") { i++; open.delete(out); return out; }
        if (src[i] === ",") { i++; continue; }
        const at = i;
        const v = value();
        if (v === end) return out;
        out.push(v);
        if (i === at) return out; // Not JSON. Stop rather than loop.
      }
    }
    if (c === "{") {
      const out: Record<string, unknown> = {};
      open.add(out);
      i++;
      for (;;) {
        space();
        if (src[i] === undefined) return out;
        if (src[i] === "}") { i++; open.delete(out); return out; }
        if (src[i] === ",") { i++; continue; }
        if (src[i] !== '"') return out;
        const key = text();
        space();
        if (!key.done || src[i] !== ":") return out;
        i++;
        const v = value();
        if (v === end) return out;
        out[key.s] = v;
      }
    }
    const m = src.slice(i).match(/^[^\s,\]}]+/)?.[0] ?? "";
    i += m.length;
    // The next character could still belong to this number or word.
    if (i >= src.length) return end;
    try { return JSON.parse(m) as unknown; } catch { return null; }
  };

  const v = value();
  return { value: v === end ? undefined : v, open };
};

/** Slides written so far, and whether each one is finished. */
export const readSlides = (src: string): { raw: Record<string, unknown>; done: boolean }[] => {
  const { value, open } = parsePartial(src);
  const list = (value as { slides?: unknown } | undefined)?.slides;
  if (!Array.isArray(list)) return [];
  return list.filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x)).map((raw) => ({ raw, done: !open.has(raw) }));
};
