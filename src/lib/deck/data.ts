import type { ChartElement } from "./types";

/** Turning what people have (Excel, Sheets, CSV) into chart data, and back. */

export type Grid = string[][];
export const MAX_ROWS = 60;
export const MAX_SERIES = 8;

/** Reads "1,234.5", "1.234,5", "$1.2M", "45%", "(300)". Returns null for anything that is not a number. */
export const parseNumber = (raw: string): number | null => {
  let s = raw.trim().replace(/[\s\u00a0']/g, "").replace(/^(-?)(?:[$€£¥₹]|USD|EUR|INR|Rs\.?)/i, "$1").replace(/(?:[$€£¥₹]|USD|EUR|INR)$/i, "").replace(/%$/, "");
  if (!s) return null;
  let sign = 1;
  if (/^\(.*\)$/.test(s)) { sign = -1; s = s.slice(1, -1).replace(/^[$€£¥₹]/, ""); }
  const unit = { k: 1e3, m: 1e6, b: 1e9 }[s.slice(-1).toLowerCase() as "k"] ?? 1;
  if (unit > 1) s = s.slice(0, -1);
  const comma = s.lastIndexOf(",");
  const dot = s.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) s = comma > dot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  // Indian and western grouping both end in groups of three.
  else if (comma >= 0) s = /^-?\d{1,3}(,\d{2,3})*,\d{3}$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3}){2,}$/.test(s)) s = s.replace(/\./g, "");
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return null;
  const n = Number(s) * unit * sign;
  return Number.isFinite(n) ? n : null;
};

/** Tab, comma or semicolon separated text, with quoted cells. */
export const parseText = (text: string): Grid => {
  const src = text.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").replace(/\n+$/, "");
  const first = src.split("\n", 1)[0];
  const sep = first.includes("\t") ? "\t" : (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: Grid = [[]];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) { rows[rows.length - 1].push(cell); cell = ""; }
    else if (c === "\n") { rows[rows.length - 1].push(cell); cell = ""; rows.push([]); }
    else cell += c;
  }
  rows[rows.length - 1].push(cell);
  return tidy(rows);
};

const tidy = (rows: Grid): Grid => {
  const kept = rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
  const cols = Math.max(0, ...kept.map((r) => r.reduce((n, c, i) => (c ? i + 1 : n), 0)));
  return kept.map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? ""));
};

/** First sheet of an .xlsx file. The format is a zip of XML files, so no extra library is needed. */
const parseXlsx = async (file: Blob): Promise<Grid> => {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(file);
  const xml = async (path: string) => {
    const text = await zip.file(path)?.async("string");
    return text ? new DOMParser().parseFromString(text, "application/xml") : null;
  };
  const all = (n: Document | Element, tag: string) => [...n.getElementsByTagNameNS("*", tag)];
  const shared = await xml("xl/sharedStrings.xml");
  const strings = shared ? all(shared, "si").map((si) => all(si, "t").map((t) => t.textContent ?? "").join("")) : [];
  // The first tab the user sees is not always sheet1.xml.
  const book = await xml("xl/workbook.xml");
  const rels = await xml("xl/_rels/workbook.xml.rels");
  const rid = book && all(book, "sheet")[0]?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
  const target = rels && all(rels, "Relationship").find((r) => r.getAttribute("Id") === rid)?.getAttribute("Target");
  const sheet = (target && (await xml(target.startsWith("/") ? target.slice(1) : `xl/${target}`))) || (await xml("xl/worksheets/sheet1.xml"));
  if (!sheet) throw new Error("No sheet was found in this file.");
  const rows: Grid = [];
  all(sheet, "c").forEach((c) => {
    const m = c.getAttribute("r")?.match(/^([A-Z]+)(\d+)$/);
    if (!m) return;
    const col = [...m[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
    const row = +m[2] - 1;
    if (row > 500 || col > 50) return;
    const v = all(c, "v")[0]?.textContent ?? "";
    const type = c.getAttribute("t");
    const value = type === "s" ? strings[+v] ?? "" : type === "inlineStr" ? all(c, "t").map((t) => t.textContent).join("") : v;
    while (rows.length <= row) rows.push([]);
    while (rows[row].length <= col) rows[row].push("");
    rows[row][col] = value;
  });
  return tidy(rows);
};

export const readDataFile = async (file: File): Promise<Grid> => {
  if (file.size > 5 * 1024 * 1024) throw new Error("Files can be up to 5 MB.");
  const name = file.name.toLowerCase();
  if (name.endsWith(".xls")) throw new Error("This is an old Excel format. Save it as .xlsx or .csv first.");
  const grid = name.endsWith(".xlsx") ? await parseXlsx(file) : parseText(await file.text());
  if (!grid.length) throw new Error("This file has no data.");
  return grid;
};

/** Adds the header row or label column when the pasted data has none. */
export const withHeaders = (g: Grid): Grid => {
  if (!g.length || !g[0].length) return [["", "Series 1"], ["", ""]];
  let grid = g;
  if (grid[0].length === 1) {
    const numeric = grid.slice(1).every((r) => parseNumber(r[0]) !== null) && (grid.length > 1 || parseNumber(grid[0][0]) !== null);
    if (numeric) grid = grid.map((r, i) => [parseNumber(grid[0][0]) === null ? (i ? String(i) : "") : String(i + 1), ...r]);
    else grid = grid.map((r, i) => [r[0], i || parseNumber(r[0]) !== null ? "" : "Value"]);
  }
  // Text above the numbers means there is a header. Year-like headers have an empty or text corner.
  const top = grid[0].slice(1);
  const numbersOnTop = top.some((c) => c) && top.every((c) => !c || parseNumber(c) !== null);
  const yearLike = top.length > 1 && top.every((c) => /^(19|20)\d\d$/.test(c)) && (!grid[0][0] || parseNumber(grid[0][0]) === null) && !(grid[1] && /^(19|20)\d\d$/.test(grid[1][1] ?? ""));
  if (numbersOnTop && !yearLike) grid = [["", ...top.map((_, i) => `Series ${i + 1}`)], ...grid];
  return grid;
};

export interface ChartData { labels: string[]; series: { name: string; values: number[] }[] }

export const gridToChart = (grid: Grid): ChartData | null => {
  const [head, ...body] = grid;
  if (!head) return null;
  const rows = body.filter((r) => r.some((c) => c.trim())).slice(0, MAX_ROWS);
  const cols = head.map((_, i) => i).slice(1).filter((c) => rows.some((r) => parseNumber(r[c] ?? "") !== null)).slice(0, MAX_SERIES);
  if (!rows.length || !cols.length) return null;
  return {
    labels: rows.map((r, i) => r[0]?.trim() || String(i + 1)),
    series: cols.map((c, i) => ({ name: head[c]?.trim() || `Series ${i + 1}`, values: rows.map((r) => parseNumber(r[c] ?? "") ?? 0) })),
  };
};

export const chartToGrid = (c: Pick<ChartElement, "labels" | "series">): Grid => [
  ["", ...c.series.map((s) => s.name)],
  ...c.labels.map((l, i) => [l, ...c.series.map((s) => String(s.values[i] ?? 0))]),
];

export const transpose = (g: Grid): Grid => (g[0] ?? []).map((_, c) => g.map((r) => r[c] ?? ""));

/** "%" or a currency sign shared by the pasted numbers, so the axis can show it too. */
export const detectUnits = (g: Grid): { prefix?: string; suffix?: string } => {
  const cells = g.slice(1).flatMap((r) => r.slice(1)).filter((c) => parseNumber(c) !== null);
  if (!cells.length) return {};
  if (cells.every((c) => c.trim().endsWith("%"))) return { suffix: "%" };
  const sign = cells[0].trim().match(/^[$€£¥₹]/)?.[0];
  return sign && cells.every((c) => c.trim().startsWith(sign)) ? { prefix: sign } : {};
};
