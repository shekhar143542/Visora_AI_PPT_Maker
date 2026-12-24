import JSZip from "jszip";
import { v4 as uuid } from "uuid";
import { SLIDE_H, SLIDE_W, type ChartElement, type ChartKind, type DeckElement, type DeckSlide, type Paragraph, type Run, type ShapeKind, type SlideBackground, type TextStyle } from "@/lib/deck/types";
import { isEmptyText, plainText } from "@/lib/deck/text";
import { MAX_SLIDES, type Look, type ReadDeck } from "./types";

/**
 * Reads a PowerPoint file in the browser and keeps what is really there: positions, wording, colours,
 * pictures, tables, charts and notes. A slide inherits from its layout, which inherits from its master.
 */

type Rels = Map<string, { target: string; type: string }>;
interface Part { doc: Document; path: string; rels: Rels }

/** Prefixes differ between files, so elements are found by their local name. */
const kids = (n: Element | null | undefined, name?: string) => (n ? [...n.children].filter((c) => !name || c.localName === name) : []);
const kid = (n: Element | null | undefined, ...path: string[]): Element | null =>
  path.reduce<Element | null>((at, name) => (at ? [...at.children].find((c) => c.localName === name) ?? null : null), n ?? null);
const all = (n: Element | Document, name: string) => [...n.getElementsByTagNameNS("*", name)];
const num = (n: Element | null | undefined, a: string, or = 0) => { const v = n?.getAttribute(a); return v == null || v === "" || Number.isNaN(+v) ? or : +v; };
const relId = (n: Element | null | undefined, name: string) => [...(n?.attributes ?? [])].find((a) => a.localName === name && a.name.includes(":"))?.value;

const resolvePath = (from: string, target: string) => {
  if (target.startsWith("/")) return target.slice(1);
  const out = from.split("/").slice(0, -1);
  target.split("/").forEach((p) => { if (p === "..") out.pop(); else if (p !== ".") out.push(p); });
  return out.join("/");
};

/* ------------------------------------------------------------------ colours */

const PRESET: Record<string, string> = { white: "ffffff", black: "000000", red: "ff0000", green: "008000", blue: "0000ff", yellow: "ffff00", orange: "ffa500", gray: "808080", grey: "808080", purple: "800080", navy: "000080", teal: "008080" };
const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
const rgb = (h: string) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => c.map((v) => clamp(v).toString(16).padStart(2, "0")).join("");

/** Lighter or darker versions of a theme colour, as PowerPoint calculates them. */
const adjust = (base: string, node: Element) => {
  let c = rgb(base);
  const [mod, off] = [kid(node, "lumMod"), kid(node, "lumOff")];
  if (mod || off) {
    const [r, g, b] = c.map((v) => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let l = (max + min) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    l = Math.max(0, Math.min(1, l * (mod ? num(mod, "val") / 1e5 : 1) + (off ? num(off, "val") / 1e5 : 0)));
    const k = (1 - Math.abs(2 * l - 1)) * s, x = k * (1 - Math.abs((h % 2) - 1)), m = l - k / 2;
    c = [[k, x, 0], [x, k, 0], [0, k, x], [0, x, k], [x, 0, k], [k, 0, x]][Math.floor(h) % 6].map((v) => (v + m) * 255);
  }
  const shade = kid(node, "shade"), tint = kid(node, "tint");
  if (shade) c = c.map((v) => v * (num(shade, "val") / 1e5));
  if (tint) { const t = num(tint, "val") / 1e5; c = c.map((v) => v * t + 255 * (1 - t)); }
  return hex(c);
};

class Colours {
  constructor(private theme: Map<string, string>, private map: Map<string, string>) {}
  /** The colour inside a node such as solidFill. Undefined when it has none. */
  in(node: Element | null | undefined, placeholder?: string): string | undefined {
    for (const c of kids(node)) {
      const val = c.getAttribute("val") ?? "";
      let base: string | undefined;
      if (c.localName === "srgbClr") base = val;
      else if (c.localName === "sysClr") base = c.getAttribute("lastClr") ?? (val === "window" ? "ffffff" : "000000");
      else if (c.localName === "prstClr") base = PRESET[val] ?? "808080";
      else if (c.localName === "schemeClr") base = val === "phClr" ? placeholder?.slice(1) : this.theme.get(this.map.get(val) ?? val);
      if (base && /^[0-9a-f]{6}$/i.test(base)) return `#${adjust(base.toLowerCase(), c)}`;
    }
  }
  named(name: string) { const c = this.theme.get(this.map.get(name) ?? name); return c ? `#${c}` : undefined; }
  /** One colour for a fill. A gradient becomes its middle colour. "none" when see-through. */
  fill(props: Element | null | undefined): string | undefined {
    if (kid(props, "noFill")) return "none";
    const solid = kid(props, "solidFill") ?? kid(props, "pattFill", "fgClr");
    if (solid) return this.in(solid);
    const stops = kids(kid(props, "gradFill", "gsLst"), "gs");
    if (stops.length) return this.in(stops[Math.floor(stops.length / 2)]);
  }
  opacity(props: Element | null | undefined) {
    const a = kid(props, "solidFill")?.getElementsByTagNameNS("*", "alpha")[0];
    return a ? num(a, "val", 1e5) / 1e5 : 1;
  }
}

/* ------------------------------------------------------------------ geometry */

interface Frame { x: number; y: number; w: number; h: number; rot: number; flip: boolean }
/** Position on the slide = position in the file x scale + offset. */
interface Space { sx: number; sy: number; dx: number; dy: number }

const readFrame = (xfrm: Element | null, s: Space): Frame | null => {
  const off = kid(xfrm, "off"), ext = kid(xfrm, "ext");
  if (!off || !ext) return null;
  return {
    x: num(off, "x") * s.sx + s.dx, y: num(off, "y") * s.sy + s.dy, w: num(ext, "cx") * s.sx, h: num(ext, "cy") * s.sy,
    rot: num(xfrm, "rot") / 60000, flip: (xfrm!.getAttribute("flipH") === "1") !== (xfrm!.getAttribute("flipV") === "1"),
  };
};
const inGroup = (grp: Element, s: Space): Space => {
  const x = kid(grp, "grpSpPr", "xfrm");
  const [off, ext, co, ce] = ["off", "ext", "chOff", "chExt"].map((n) => kid(x, n));
  if (!off || !ext || !co || !ce) return s;
  const kx = num(ce, "cx") ? num(ext, "cx") / num(ce, "cx") : 1;
  const ky = num(ce, "cy") ? num(ext, "cy") / num(ce, "cy") : 1;
  return { sx: s.sx * kx, sy: s.sy * ky, dx: s.dx + (num(off, "x") - num(co, "x") * kx) * s.sx, dy: s.dy + (num(off, "y") - num(co, "y") * ky) * s.sy };
};
const place = (f: Frame) => ({ id: uuid(), x: Math.round(f.x), y: Math.round(f.y), w: Math.max(1, Math.round(f.w)), h: Math.max(1, Math.round(f.h)), ...(f.rot && { rotation: Math.round(f.rot) }) });

const SHAPES: Record<string, ShapeKind> = {
  roundRect: "round", round2SameRect: "round", flowChartAlternateProcess: "round", flowChartTerminator: "round", ellipse: "ellipse", flowChartConnector: "ellipse", triangle: "triangle", diamond: "diamond", flowChartDecision: "diamond",
  hexagon: "hexagon", rightArrow: "arrow", chevron: "chevron", homePlate: "chevron", star5: "star", line: "line", straightConnector1: "line",
};

/* ------------------------------------------------------------------ the reader */

const TITLES = ["title", "ctrTitle"];
/** Date, footer and slide number: furniture, not content. */
const FURNITURE = ["dt", "ftr", "sldNum", "hdr"];

export const readPptx = async (file: File): Promise<ReadDeck> => {
  const zip = await JSZip.loadAsync(file).catch(() => { throw new Error("This file is not a readable PowerPoint file. If it has a password, remove it first."); });
  const parts = new Map<string, Promise<Part | null>>();
  const xml = async (path: string) => {
    const text = await zip.file(path)?.async("string");
    if (!text) return null;
    const doc = new DOMParser().parseFromString(text, "application/xml");
    return doc.getElementsByTagName("parsererror").length ? null : doc;
  };
  const part = (path: string): Promise<Part | null> => {
    const hit = parts.get(path);
    if (hit) return hit;
    const job = (async () => {
      const doc = await xml(path);
      if (!doc) return null;
      const rels: Rels = new Map();
      const list = await xml(path.replace(/([^/]+)$/, "_rels/$1.rels"));
      if (list) all(list, "Relationship").forEach((r) => {
        const outside = r.getAttribute("TargetMode") === "External";
        rels.set(r.getAttribute("Id") ?? "", { target: outside ? r.getAttribute("Target") ?? "" : resolvePath(path, r.getAttribute("Target") ?? ""), type: (r.getAttribute("Type") ?? "").split("/").pop() ?? "" });
      });
      return { doc, path, rels };
    })();
    parts.set(path, job);
    return job;
  };
  const linked = async (p: Part | null, type: string) => {
    const r = p && [...p.rels.values()].find((x) => x.type === type);
    return r ? part(r.target) : null;
  };

  const show = await part("ppt/presentation.xml");
  if (!show) throw new Error("This file is not a readable PowerPoint file.");
  const size = all(show.doc, "sldSz")[0];
  const [cx, cy] = [num(size, "cx", 12192000), num(size, "cy", 6858000)];
  // Fit any slide shape into 16:9 without stretching it.
  const k = Math.min(SLIDE_W / cx, SLIDE_H / cy);
  const page: Space = { sx: k, sy: k, dx: (SLIDE_W - cx * k) / 2, dy: (SLIDE_H - cy * k) / 2 };
  const paths = all(show.doc, "sldId").map((s) => show.rels.get(relId(s, "id") ?? "")?.target).filter((p): p is string => !!p);
  if (!paths.length) throw new Error("This PowerPoint file has no slides.");
  if (paths.length > MAX_SLIDES) throw new Error(`This presentation has ${paths.length} slides. The Critic reads up to ${MAX_SLIDES}.`);

  const pictures = new Map<string, Promise<string | null>>();
  const files: Blob[] = [];
  let unread = 0;
  const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp", svg: "image/svg+xml" };
  const picture = (p: Part, id?: string) => {
    const target = id ? p.rels.get(id)?.target : undefined;
    if (!target) return Promise.resolve(null);
    if (!pictures.has(target)) pictures.set(target, (async () => {
      const type = TYPES[target.split(".").pop()?.toLowerCase() ?? ""];
      const data = type ? await zip.file(target)?.async("blob") : null;
      if (!data) { unread++; return null; } // EMF, WMF and TIFF: browsers cannot show them
      const blob = data.slice(0, data.size, type);
      files.push(blob);
      return URL.createObjectURL(blob);
    })());
    return pictures.get(target)!;
  };

  let look: Look | null = null;
  const slides: DeckSlide[] = [];

  for (const path of paths) {
    const slide = await part(path);
    if (!slide) throw new Error("One of the slides in this file is damaged.");
    const layout = await linked(slide, "slideLayout");
    const master = await linked(layout, "slideMaster");
    const themePart = await linked(master, "theme");

    const scheme = new Map<string, string>();
    kids(themePart ? all(themePart.doc, "clrScheme")[0] : null).forEach((c) => {
      const v = c.firstElementChild;
      const h = v?.getAttribute("lastClr") ?? v?.getAttribute("val") ?? "";
      if (/^[0-9a-f]{6}$/i.test(h)) scheme.set(c.localName, h.toLowerCase());
    });
    const map = new Map<string, string>([["bg1", "lt1"], ["tx1", "dk1"], ["bg2", "lt2"], ["tx2", "dk2"]]);
    [master ? all(master.doc, "clrMap")[0] : null, all(slide.doc, "overrideClrMapping")[0]].forEach((m) => m && [...m.attributes].forEach((a) => map.set(a.name, a.value)));
    const colours = new Colours(scheme, map);
    const fonts = themePart ? all(themePart.doc, "fontScheme")[0] : null;
    const major = kid(fonts, "majorFont", "latin")?.getAttribute("typeface") || "Arial";
    const minor = kid(fonts, "minorFont", "latin")?.getAttribute("typeface") || "Arial";
    const family = (name?: string | null) => {
      const f = !name || name === "+mn-lt" ? minor : name === "+mj-lt" ? major : name;
      return f.startsWith("+") ? undefined : `'${f.replace(/['"]/g, "")}', sans-serif`;
    };

    const tree = (p: Part | null) => (p ? kid(p.doc.documentElement, "cSld", "spTree") : null);
    const phOf = (sp: Element) => kid(sp, "nvSpPr", "nvPr", "ph") ?? kid(sp, "nvPicPr", "nvPr", "ph") ?? kid(sp, "nvGraphicFramePr", "nvPr", "ph");
    /** The matching placeholder on the layout, then on the master. */
    const parents = (ph: Element | null): Element[] => {
      if (!ph) return [];
      const type = ph.getAttribute("type") ?? "body", idx = ph.getAttribute("idx");
      const same = (a: string, b: string) => a === b || (TITLES.includes(a) && TITLES.includes(b)) || (b === "body" && ["subTitle", "obj", "body"].includes(a));
      const inPart = (p: Part | null, byIdx: boolean) => {
        const list = kids(tree(p), "sp").map((sp) => ({ sp, ph: phOf(sp) })).filter((x) => x.ph);
        return (byIdx && idx ? list.find((x) => x.ph!.getAttribute("idx") === idx) : undefined) ?? list.find((x) => same(type, x.ph!.getAttribute("type") ?? "body"));
      };
      return [inPart(layout, true)?.sp, inPart(master, false)?.sp].filter((x): x is Element => !!x);
    };

    const readText = (body: Element | null, ph: Element | null, up: Element[], fontRef?: string): (TextStyle & { inset: number[] }) | null => {
      if (!body) return null;
      const phType = ph ? ph.getAttribute("type") ?? "body" : null;
      const isTitle = !!phType && TITLES.includes(phType);
      const styles = master ? kid(master.doc.documentElement, "txStyles", isTitle ? "titleStyle" : phType ? "bodyStyle" : "otherStyle") : null;
      const defaults = kid(show.doc.documentElement, "defaultTextStyle");
      const chain = (level: number) => [body, ...up.map((u) => kid(u, "txBody"))].map((b) => kid(b, "lstStyle", `lvl${level}pPr`)).concat(kid(styles, `lvl${level}pPr`), kid(defaults, `lvl${level}pPr`)).filter((x): x is Element => !!x);
      const boxes = [body, ...up.map((u) => kid(u, "txBody"))].map((b) => kid(b, "bodyPr")).filter((x): x is Element => !!x);
      const attr = (name: string) => boxes.find((b) => b.hasAttribute(name))?.getAttribute(name);
      const shrink = num(kid(boxes[0], "normAutofit"), "fontScale", 1e5) / 1e5;
      const inherited = <T,>(props: (Element | null)[], get: (p: Element) => T | undefined | null): T | undefined => { for (const p of props) { const v = p && get(p); if (v != null) return v as T; } };

      const paras: Paragraph[] = [];
      let first: { size: number; color?: string; bold: boolean; italic: boolean; font?: string; align?: string } | undefined;
      let bullets = 0, numbers = 0, filled = 0;
      let spacing: number | undefined;
      kids(body, "p").forEach((p) => {
        const pPr = kid(p, "pPr");
        const level = num(pPr, "lvl") + 1;
        const up2 = chain(level);
        const props = [pPr, ...up2];
        const runs: Run[] = [];
        const line: Paragraph[] = [runs];
        kids(p).forEach((r) => {
          if (r.localName === "br") { line.push([]); return; }
          if (r.localName !== "r" && r.localName !== "fld") return;
          const t = kid(r, "t")?.textContent ?? "";
          if (!t) return;
          const rPr = kid(r, "rPr");
          const chainR = [rPr, ...up2.map((x) => kid(x, "defRPr"))];
          const flag = (name: string) => inherited(chainR, (x) => x.getAttribute(name));
          const s = {
            size: (num({ getAttribute: () => flag("sz") ?? null } as unknown as Element, "sz", 1800) / 100) * 12700 * k * shrink,
            color: inherited(chainR, (x) => colours.fill(x)) ?? fontRef ?? colours.named("tx1"),
            bold: ["1", "true"].includes(flag("b") ?? ""), italic: ["1", "true"].includes(flag("i") ?? ""),
            font: family(inherited(chainR, (x) => kid(x, "latin")?.getAttribute("typeface"))),
            align: inherited(props, (x) => x.getAttribute("algn")),
          };
          first ??= s;
          const u = rPr?.getAttribute("u"), strike = rPr?.getAttribute("strike");
          line[line.length - 1].push({
            t: t.replace(/\s*\n\s*/g, " "),
            ...(s.bold !== first.bold && { b: s.bold }), ...(s.italic !== first.italic && { i: s.italic }),
            ...(u && u !== "none" && { u: true }), ...(strike && strike !== "noStrike" && { s: true }),
            ...(s.color && s.color !== first.color && { c: s.color }),
          });
        });
        if (line.some((l) => l.some((r) => r.t.trim()))) {
          filled++;
          const mark = inherited(props, (x) => kids(x).find((c) => /^bu(None|Char|AutoNum|Blip)$/.test(c.localName))?.localName);
          if (mark === "buAutoNum") numbers++;
          else if (mark && mark !== "buNone") bullets++;
          spacing ??= num(inherited(props, (x) => kid(x, "lnSpc", "spcPct")), "val") / 1e5 || undefined;
        }
        paras.push(...line);
      });
      while (paras.length && !paras[paras.length - 1].some((r) => r.t.trim())) paras.pop();
      if (!first || isEmptyText(paras)) return null;
      const listed = numbers > filled / 2 ? "number" : bullets > filled / 2 ? "bullet" : "none";
      const anchor = attr("anchor");
      return {
        paras, size: Math.max(6, Math.round(first.size * 10) / 10), color: first.color ?? "#000000", bold: first.bold, italic: first.italic, font: first.font,
        align: first.align === "ctr" ? "center" : first.align === "r" ? "right" : "left", valign: anchor === "ctr" ? "middle" : anchor === "b" ? "bottom" : "top",
        lineHeight: Math.round(1.2 * (spacing ?? 1) * 100) / 100, list: listed,
        inset: [["lIns", 91440], ["tIns", 45720], ["rIns", 91440], ["bIns", 45720]].map(([n, d]) => (+(attr(n as string) ?? d) || 0) * k),
      };
    };

    const readChart = async (p: Part, id: string | undefined): Promise<Omit<ChartElement, "id" | "x" | "y" | "w" | "h"> | null> => {
      const c = id && p.rels.get(id) ? await part(p.rels.get(id)!.target) : null;
      const plot = c && all(c.doc, "plotArea")[0];
      const node = kids(plot).find((x) => /Chart$/.test(x.localName) && kids(x, "ser").length);
      if (!node) return null;
      const points = (n: Element | null) => {
        const cache = n && ["strCache", "numCache", "strLit", "numLit"].map((x) => all(n, x)[0]).find(Boolean);
        const out: string[] = [];
        kids(cache, "pt").forEach((pt) => { out[num(pt, "idx")] = kid(pt, "v")?.textContent ?? ""; });
        return Array.from(out, (x) => x ?? "");
      };
      const kinds: [RegExp, ChartKind][] = [[/^bar/, kid(node, "barDir")?.getAttribute("val") === "bar" ? "bar" : "column"], [/^line/, "line"], [/^area/, "area"], [/^doughnut/, "doughnut"], [/^(pie|ofPie)/, "pie"], [/^radar/, "radar"]];
      const kind = kinds.find(([re]) => re.test(node.localName))?.[1];
      if (!kind) return null;
      const sers = kids(node, "ser");
      const series = sers.map((s, i) => ({ name: points(kid(s, "tx")).join(" ") || `Series ${i + 1}`, values: points(kid(s, "val")).map((v) => +v || 0) }));
      const labels = points(kid(sers[0], "cat"));
      const n = Math.max(labels.length, ...series.map((s) => s.values.length));
      if (!n) return null;
      const round = kind === "pie" || kind === "doughnut";
      const marks = round ? kids(sers[0], "dPt").map((d) => colours.fill(kid(d, "spPr"))) : sers.map((s) => colours.fill(kid(s, "spPr")) ?? colours.fill(kid(s, "spPr", "ln")));
      const title = kid(c!.doc.documentElement, "chart", "title");
      return {
        type: "chart", chart: kind, labels: Array.from({ length: n }, (_, i) => labels[i] || String(i + 1)), series: series.map((s) => ({ ...s, values: Array.from({ length: n }, (_, i) => s.values[i] ?? 0) })),
        ...(marks.length && marks.every((m) => m && m !== "none") && { colors: marks as string[] }),
        ...(kid(node, "grouping")?.getAttribute("val")?.includes("tacked") && { stacked: true }), ...(title && all(title, "t").length && { title: all(title, "t").map((t) => t.textContent).join("") }),
      };
    };

    const read = async (p: Part, node: Element, s: Space, decor: boolean): Promise<DeckElement[]> => {
      const out: DeckElement[] = [];
      for (const n of kids(node)) {
        if (n.localName === "AlternateContent") {
          const choice = kid(n, "Choice"), got = choice ? await read(p, choice, s, decor) : [];
          out.push(...(got.length ? got : kid(n, "Fallback") ? await read(p, kid(n, "Fallback")!, s, decor) : []));
          continue;
        }
        if (n.localName === "grpSp") { out.push(...(await read(p, n, inGroup(n, s), decor))); continue; }
        if ([...n.children].some((c) => /^nv/.test(c.localName) && kid(c, "cNvPr")?.getAttribute("hidden") === "1")) continue;
        const ph = phOf(n);
        // On a layout or master, placeholders are only patterns for the slides.
        if (ph && (decor || FURNITURE.includes(ph.getAttribute("type") ?? ""))) continue;
        const up = decor ? [] : parents(ph);
        const spPr = kid(n, "spPr");
        const frame = readFrame(kid(spPr, "xfrm") ?? kid(n, "xfrm") ?? null, s) ?? up.map((u) => readFrame(kid(u, "spPr", "xfrm"), page)).find(Boolean) ?? null;
        if (!frame) continue;
        const locked = decor ? { locked: true } : {};
        const style = kid(n, "style");

        if (n.localName === "pic" || (n.localName === "sp" && kid(spPr, "blipFill"))) {
          const fill = kid(n, "blipFill") ?? kid(spPr, "blipFill");
          const src = await picture(p, relId(kid(fill, "blip"), "embed"));
          const crop = kid(fill, "srcRect");
          const alt = (kid(n, "nvPicPr", "cNvPr") ?? kid(n, "nvSpPr", "cNvPr"))?.getAttribute("descr") ?? "";
          if (src) out.push({ ...place(frame), type: "image", src, alt, fit: crop ? "cover" : "contain", radius: kid(spPr, "prstGeom")?.getAttribute("prst") === "ellipse" ? Math.min(frame.w, frame.h) / 2 : 0, ...locked });
          if (n.localName === "pic") continue;
        }
        if (n.localName === "graphicFrame") {
          const table = all(n, "tbl")[0], chart = all(n, "chart")[0], art = all(n, "relIds")[0];
          if (table) {
            const cells = kids(table, "tr").map((r) => kids(r, "tc").map((c) => kids(kid(c, "txBody"), "p").map((x) => all(x, "t").map((t) => t.textContent).join("")).join(" ").trim()));
            const cols = Math.max(...cells.map((r) => r.length));
            const sz = all(table, "rPr").map((r) => num(r, "sz")).find(Boolean) ?? 1400;
            if (cols) out.push({ ...place(frame), type: "table", cells: cells.map((r) => [...r, ...Array(cols - r.length).fill("")]), header: kid(table, "tblPr")?.getAttribute("firstRow") === "1", size: Math.round((sz / 100) * 12700 * k), ...locked });
          } else if (chart) {
            const c = await readChart(p, relId(chart, "id"));
            if (c) out.push({ ...place(frame), ...c } as DeckElement); else unread++;
          } else if (art) {
            // SmartArt: PowerPoint stores a drawn copy next to it.
            const drawn = [...p.rels.values()].filter((r) => r.type === "diagramDrawing");
            const data = p.rels.get(relId(art, "dm") ?? "")?.target.match(/(\d+)\.xml$/)?.[1];
            const d = await part((drawn.find((r) => r.target.endsWith(`drawing${data}.xml`)) ?? drawn[0])?.target ?? "");
            const root = d && kid(d.doc.documentElement, "spTree");
            if (d && root) out.push(...(await read(d, root, { ...page, dx: frame.x, dy: frame.y }, false))); else unread++;
          }
          continue;
        }
        if (n.localName !== "sp" && n.localName !== "cxnSp") continue;

        const geom = kid(spPr, "prstGeom")?.getAttribute("prst") ?? (kid(spPr, "custGeom") ? "custom" : "rect");
        const kind = n.localName === "cxnSp" ? "line" : SHAPES[geom] ?? "rect";
        const ln = kid(spPr, "ln");
        const refLine = num(kid(style, "lnRef"), "idx") ? colours.in(kid(style, "lnRef")) : undefined;
        const lineFill = colours.fill(ln) ?? refLine;
        const stroke = lineFill && lineFill !== "none" ? { stroke: lineFill, strokeWidth: Math.max(1, Math.round(num(ln, "w", 9525) * k * 10) / 10) } : {};
        if (kind === "line") {
          // Our lines run through the middle of their box, so a sloping one is turned.
          const length = Math.hypot(frame.w, frame.h), angle = (Math.atan2(frame.h, frame.w) * 180) / Math.PI * (frame.flip ? -1 : 1);
          if (stroke.stroke) out.push({ ...place({ ...frame, x: frame.x + frame.w / 2 - length / 2, y: frame.y + frame.h / 2 - 5, w: length, h: 10, rot: frame.rot + angle }), type: "shape", shape: "line", fill: stroke.stroke, strokeWidth: stroke.strokeWidth, paras: [[]], size: 18, color: "text", ...((kid(ln, "tailEnd")?.getAttribute("type") ?? "none") !== "none" && { arrow: "end" as const }), ...locked });
          continue;
        }
        const refFill = num(kid(style, "fillRef"), "idx") ? colours.in(kid(style, "fillRef")) : undefined;
        const own = colours.fill(spPr) ?? up.map((u) => colours.fill(kid(u, "spPr"))).find(Boolean) ?? refFill;
        // A freehand outline cannot be redrawn as a box, so only its words are kept.
        const fill = geom === "custom" || !own ? "none" : own;
        const text = readText(kid(n, "txBody"), ph, up, colours.in(kid(style, "fontRef")));
        const role = ph && TITLES.includes(ph.getAttribute("type") ?? "") ? { role: "title" } : {};
        if (fill === "none" && !stroke.stroke) {
          if (!text) continue;
          const { inset: [l, t, r, b], ...styleOf } = text;
          out.push({ ...place({ ...frame, x: frame.x + l, y: frame.y + t, w: frame.w - l - r, h: frame.h - t - b }), type: "text", ...styleOf, ...role, ...locked });
        } else {
          const { inset: _inset, ...styleOf } = text ?? { inset: [], paras: [[]] as Paragraph[], size: 18, color: "#000000", align: "center" as const, valign: "middle" as const };
          const alpha = colours.opacity(spPr);
          out.push({ ...place(frame), type: "shape", shape: kind, fill, ...stroke, ...(kind === "round" && { radius: Math.round(Math.min(frame.w, frame.h) * (num(kids(kid(spPr, "prstGeom", "avLst"), "gd")[0], "x") || 0.16)) }), ...(alpha < 1 && !text && { opacity: alpha }), ...styleOf, ...role, ...locked });
        }
      }
      return out;
    };

    let background: SlideBackground | undefined;
    for (const p of [slide, layout, master]) {
      const bg = p && kid(p.doc.documentElement, "cSld", "bg");
      if (!bg) continue;
      const src = await picture(p!, relId(kid(bg, "bgPr", "blipFill", "blip"), "embed"));
      const color = colours.fill(kid(bg, "bgPr")) ?? colours.in(kid(bg, "bgRef"));
      background = src ? { image: src, color: color && color !== "none" ? color : undefined } : { color: color && color !== "none" ? color : "#ffffff" };
      break;
    }
    background ??= { color: colours.named("bg1") ?? "#ffffff" };

    const hides = (p: Part | null) => p?.doc.documentElement.getAttribute("showMasterSp") === "0";
    const elements: DeckElement[] = [];
    if (!hides(slide)) {
      if (!hides(layout) && master) elements.push(...(await read(master, tree(master)!, page, true)));
      if (layout) elements.push(...(await read(layout, tree(layout)!, page, true)));
    }
    elements.push(...(await read(slide, tree(slide)!, page, false)));

    const notesPart = await linked(slide, "notesSlide");
    const notes = notesPart ? kids(tree(notesPart), "sp").filter((sp) => phOf(sp)?.getAttribute("type") === "body").flatMap((sp) => kids(kid(sp, "txBody"), "p").map((p) => all(p, "t").map((t) => t.textContent).join(""))).join("\n").trim() : "";
    const title = elements.find((e) => e.role === "title" && "paras" in e);
    const order = slides.length;
    slides.push({
      id: uuid(), slideName: (title && "paras" in title ? plainText(title.paras).replace(/\s+/g, " ").trim() : "") || `Slide ${order + 1}`, slideOrder: order, type: "blank",
      content: { id: uuid(), type: "blank", name: "blank", content: "" }, elements, background, ...(notes && { notes }), ...(slide.doc.documentElement.getAttribute("show") === "0" && { hidden: true }),
    } as DeckSlide);
    look ??= { bg: colours.named("bg1") ?? "#ffffff", text: colours.named("tx1") ?? "#111111", accent: colours.named("accent1") ?? "#2f5bea", heading: family("+mj-lt")!, body: family("+mn-lt")! };
  }

  return { title: file.name.replace(/\.[^.]+$/, ""), slides, look: look!, unread };
};
