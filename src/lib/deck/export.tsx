"use client";

import React from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import type PptxGenJS from "pptxgenjs";
import type { Theme } from "@/lib/types";
import { SlideCanvas } from "@/components/deck/SlideView";
import { cardRadius, FILTERS } from "@/components/deck/ElementView";
import { chartColors } from "@/components/deck/ChartView";
import { cleanLink, videoInfo } from "./video";
import { SLIDE_H, SLIDE_W, type DeckColor, type DeckSlide, type ShapeKind, type TextStyle } from "./types";
import { getPalette, resolveColor, type Palette } from "./palette";
import { artSource } from "./artwork";
import { isEmptyText } from "./text";

export type ExportFormat = "pptx" | "pdf" | "images" | "html";
type Progress = (done: number, total: number) => void;

const safeName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 100) || "presentation";
const save = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

/* ------------------------------------------------------------------ rendering slides off screen */

const withRendered = async <T,>(slides: DeckSlide[], theme: Theme, fn: (node: HTMLElement, i: number) => Promise<T>) => {
  const host = document.createElement("div");
  // Off screen, but still laid out by the browser.
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${SLIDE_W}px;height:${SLIDE_H}px;`;
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    await document.fonts?.ready;
    const out: T[] = [];
    for (let i = 0; i < slides.length; i++) {
      flushSync(() => root.render(<SlideCanvas key={slides[i].id} slide={slides[i]} theme={theme} />));
      await Promise.all([...host.querySelectorAll("img")].map((img) =>
        img.complete ? null : new Promise((r) => {
          img.onload = r;
          img.addEventListener("error", r);
          setTimeout(r, 12_000);
        })));
      // Let a failed picture swap to its placeholder.
      await new Promise((r) => setTimeout(r, 30));
      out.push(await fn(host.firstElementChild as HTMLElement, i));
    }
    return out;
  } finally {
    root.unmount();
    host.remove();
  }
};

/** `look` sees every slide in the page just before it is drawn. */
export const toCanvases = async (slides: DeckSlide[], theme: Theme, scale: number, progress?: Progress, look?: (node: HTMLElement, i: number) => void) => {
  const html2canvas = (await import("html2canvas")).default;
  // html2canvas finds the text baseline with a hidden inline picture. Tailwind makes every picture
  // a block, which would push all text down a few pixels.
  const fix = document.createElement("style");
  fix.textContent = 'body > div[style*="visibility: hidden"] > span + img { display: inline-block !important }';
  document.head.appendChild(fix);
  return withRendered(slides, theme, async (node, i) => {
    look?.(node, i);
    const canvas = await html2canvas(node, {
      scale, useCORS: true, logging: false, width: SLIDE_W, height: SLIDE_H, backgroundColor: null,
      windowWidth: SLIDE_W, windowHeight: SLIDE_H,
      // It also ignores object-fit, zoom and filters, so put finished pictures in their place.
      onclone: async (_doc, copy) => {
        await Promise.all([...copy.querySelectorAll("img")].map(async (img) => {
          const st = img.style;
          const at = (n: number) => parseFloat(st.objectPosition.split(" ")[n]) / 100;
          const w = img.offsetWidth;
          const h = img.offsetHeight;
          const pic = await fetchImage(img.src);
          const div = copy.ownerDocument.createElement("div");
          div.style.cssText = "width:100%;height:100%;";
          if (st.position) div.style.position = st.position;
          const fx = at(0);
          const fy = at(1);
          div.style.background = pic && w && h
            ? `url("${(await drawPicture(pic, w, h, { fit: st.objectFit === "contain" ? "contain" : "cover", zoom: +(st.transform.match(/scale\(([\d.]+)\)/)?.[1] ?? 1), fx: Number.isFinite(fx) ? fx : 0.5, fy: Number.isFinite(fy) ? fy : 0.5, filter: st.filter })).toDataURL("image/png")}") 0 0 / 100% 100% no-repeat`
            : `center / cover no-repeat url("${img.src.replace(/"/g, "%22")}")`;
          img.replaceWith(div);
        }));
      },
    });
    progress?.(i + 1, slides.length);
    return canvas;
  }).finally(() => fix.remove());
};

/** One small picture of a slide, for the AI to look at. */
export const slideShot = async (slide: DeckSlide, theme: Theme): Promise<string> => (await toCanvases([slide], theme, 1.1))[0].toDataURL("image/jpeg", 0.8);

/* ------------------------------------------------------------------ PowerPoint */

const IN = 1 / 96; // 1280 px = 13.333 in
const PT = 0.75;
const hex = (c: string) => c.replace("#", "").slice(0, 6).toUpperCase();
const SHAPE: Record<ShapeKind, string> = {
  rect: "rect", round: "roundRect", ellipse: "ellipse", triangle: "triangle", diamond: "diamond",
  hexagon: "hexagon", arrow: "rightArrow", chevron: "chevron", star: "star5", line: "line",
};
const fontName = (family?: string) => (family ?? "Arial").split(",")[0].replace(/['"]/g, "").trim() || "Arial";

const fetchImage = async (src: string): Promise<{ data: string; w: number; h: number } | null> => {
  try {
    if (src.startsWith("data:image/svg")) {
      // createImageBitmap cannot read SVG.
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = Object.assign(document.createElement("canvas"), { width: img.naturalWidth * 1.5, height: img.naturalHeight * 1.5 });
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      return { data: c.toDataURL("image/png"), w: c.width, h: c.height };
    }
    const blob = src.startsWith("data:") ? await (await fetch(src)).blob() : await (await fetch(src, { mode: "cors" })).blob();
    const bmp = await createImageBitmap(blob);
    // Re-encode: PowerPoint cannot open WebP or AVIF. Also keeps the file small.
    const k = Math.min(1, 1920 / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement("canvas"), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const png = blob.type === "image/png" || blob.type === "image/svg+xml";
    return { data: png ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.9), w: c.width, h: c.height };
  } catch {
    return null;
  }
};

interface Crop { fit?: "cover" | "contain"; zoom?: number; fx?: number; fy?: number; filter?: string; radius?: number }

/** Draw a picture the way it looks on the slide: cropped, filtered and with round corners. */
const drawPicture = async (img: { data: string; w: number; h: number }, w: number, h: number, o: Crop) => {
  const c = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w * 2)), height: Math.max(1, Math.round(h * 2)) });
  const ctx = c.getContext("2d")!;
  const picture = new Image();
  picture.src = img.data;
  await picture.decode();
  const r = Math.min((o.radius ?? 0) * 2, c.width / 2, c.height / 2);
  if (r) { ctx.beginPath(); ctx.roundRect(0, 0, c.width, c.height, r); ctx.clip(); }
  if (o.filter && o.filter !== "none") ctx.filter = o.filter;
  const k = (o.fit === "contain" ? Math.min : Math.max)(c.width / img.w, c.height / img.h) * Math.max(1, o.zoom ?? 1);
  ctx.drawImage(picture, (c.width - img.w * k) * (o.fx ?? 0.5), (c.height - img.h * k) * (o.fy ?? 0.5), img.w * k, img.h * k);
  return c;
};

const svgToPng = async (node: SVGElement, size: number) => {
  const svg = node.cloneNode(true) as SVGElement;
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.outerHTML)}`;
  await img.decode();
  const c = Object.assign(document.createElement("canvas"), { width: size, height: size });
  c.getContext("2d")!.drawImage(img, 0, 0, size, size);
  return c.toDataURL("image/png");
};

const textRuns = (s: TextStyle, color: (c?: DeckColor) => string, hyperlink?: PptxGenJS.HyperlinkProps): PptxGenJS.TextProps[] => {
  const out: PptxGenJS.TextProps[] = [];
  s.paras.forEach((p, pi) => {
    const last = pi === s.paras.length - 1;
    const runs = p.length ? p : [{ t: "" }];
    const filled = runs.some((r) => r.t);
    runs.forEach((r, ri) => out.push({
      text: r.t,
      options: {
        bold: r.b ?? s.bold ?? false,
        italic: r.i ?? s.italic ?? false,
        underline: (r.u ?? s.underline) ? { style: "sng" } : undefined,
        strike: (r.s ?? s.strike) ? "sngStrike" : undefined,
        color: color(r.c ?? s.color),
        ...(hyperlink && r.t.trim() && { hyperlink }),
        ...(ri === 0 && s.list && s.list !== "none" && filled && {
          bullet: s.list === "number" ? { type: "number", indent: s.size * 1.5 * PT } : { indent: s.size * 1.5 * PT },
        }),
        breakLine: ri === runs.length - 1 && !last,
      },
    }));
  });
  return out;
};

/** Gradients and theme artwork, as one picture shared by all slides that use the plain theme background. */
const themeBackdrop = async (node: HTMLElement) => {
  const html2canvas = (await import("html2canvas")).default;
  const c = await html2canvas(node.firstElementChild as HTMLElement, { scale: 1.5, logging: false, width: SLIDE_W, height: SLIDE_H, windowWidth: SLIDE_W, windowHeight: SLIDE_H });
  return c.toDataURL("image/jpeg", 0.92);
};

const buildPptx = async (slides: DeckSlide[], theme: Theme, title: string, progress?: Progress): Promise<Blob> => {
  const Pptx = (await import("pptxgenjs")).default;
  const pptx = new Pptx();
  pptx.defineLayout({ name: "WIDE", width: SLIDE_W * IN, height: SLIDE_H * IN });
  pptx.layout = "WIDE";
  pptx.title = title;
  pptx.company = "Visora";
  const palette: Palette = getPalette(theme);
  const color = (c?: DeckColor) => hex(resolveColor(c, palette));
  const themeFont = fontName(theme.fontFamily);

  let backdrop: string | undefined;
  const linkTo = (link?: string): PptxGenJS.HyperlinkProps | undefined => {
    if (!link) return undefined;
    if (!link.startsWith("slide:")) { const url = cleanLink(link); return url ? { url } : undefined; }
    const n = slides.findIndex((x) => x.id === link.slice(6));
    return n >= 0 ? { slide: n + 1 } : undefined;
  };

  await withRendered(slides, theme, async (node, i) => {
    const s = slides[i];
    const out = pptx.addSlide();
    const plain = !s.background?.color && !s.background?.image && (theme.gradientBackground || theme.decor);
    if (plain) backdrop ??= await themeBackdrop(node);
    out.background = plain && backdrop ? { data: backdrop } : { color: color(s.background?.color ?? "bg") };
    if (s.hidden) out.hidden = true;
    if (s.background?.image) {
      const img = await fetchImage(s.background.image);
      const full = { x: 0, y: 0, w: SLIDE_W * IN, h: SLIDE_H * IN };
      if (img) out.addImage({ data: img.data, ...full, sizing: { type: "cover", w: full.w, h: full.h } });
      if (s.background.dim) out.addShape("rect", { ...full, fill: { color: "000000", transparency: 100 - s.background.dim * 100 } });
    }
    for (let k = 0; k < s.elements.length; k++) {
      const el = s.elements[k];
      const hyperlink = linkTo(el.link);
      const pos = { x: el.x * IN, y: el.y * IN, w: el.w * IN, h: el.h * IN };
      const rotate = ((Math.round(el.rotation ?? 0) % 360) + 360) % 360;
      const transparency = Math.round(100 - (el.opacity ?? 1) * 100);
      const shadow: PptxGenJS.ShadowProps | undefined = el.shadow
        ? { type: "outer", blur: 12, offset: 6, angle: 90, color: "000000", opacity: 0.25 } : undefined;
      if (el.type === "text" || el.type === "shape") {
        const text: PptxGenJS.TextPropsOptions = {
          ...pos, rotate, fontSize: +(el.size * PT * (el.font === "heading" ? palette.heading.scale : 1)).toFixed(1),
          fontFace: el.font === "heading" ? fontName(palette.heading.font) : el.font ? fontName(el.font) : themeFont,
          align: el.align ?? "left", valign: el.valign ?? "top", lineSpacingMultiple: +((el.lineHeight ?? 1.35) / 1.2).toFixed(2),
          margin: 0, wrap: true, transparency,
        };
        if (el.type === "text") {
          if (!isEmptyText(el.paras)) out.addText(textRuns(el, color, hyperlink), text);
          continue;
        }
        if (el.shape === "line") {
          out.addShape("line", { ...pos, y: (el.y + el.h / 2) * IN, h: 0, rotate, line: { color: color(el.fill), width: (el.strokeWidth ?? 3) * PT, transparency, ...(el.arrow && { endArrowType: "triangle" as const }), ...(el.arrow === "both" && { beginArrowType: "triangle" as const }) }, hyperlink });
          continue;
        }
        const shape = {
          fill: el.fill === "none" ? undefined : { color: color(el.fill), transparency },
          line: el.stroke && el.strokeWidth !== 0 ? { color: color(el.stroke), width: (el.strokeWidth ?? 2) * PT, transparency } : undefined,
          rectRadius: el.shape === "round" ? Math.min(cardRadius(el, palette), el.w / 2, el.h / 2) * IN : undefined,
          shadow,
        };
        const kind = SHAPE[el.shape] as PptxGenJS.ShapeType;
        if (isEmptyText(el.paras)) out.addShape(kind as unknown as PptxGenJS.SHAPE_NAME, { ...pos, rotate, ...shape, hyperlink });
        else out.addText(textRuns(el, color, hyperlink), { ...text, ...shape, shape: kind as unknown as PptxGenJS.SHAPE_NAME, margin: 6 });
      } else if (el.type === "image") {
        const img = el.src ? await fetchImage(artSource(el.src, palette)) : null;
        if (!img) {
          out.addShape("rect", { ...pos, rotate, fill: { color: color("accentSoft") } });
          continue;
        }
        const c = await drawPicture(img, el.w, el.h, { ...el, filter: el.filter ? FILTERS[el.filter] : undefined });
        out.addImage({
          data: el.radius || el.fit === "contain" ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.9), ...pos, rotate, transparency,
          altText: el.alt || undefined, shadow, hyperlink,
        });
      } else if (el.type === "video") {
        const info = videoInfo(el.url);
        const poster = info?.poster ? await fetchImage(info.poster) : null;
        const link = info ? { url: info.watch, tooltip: "Watch video" } : undefined;
        if (poster) out.addImage({ data: (await drawPicture(poster, el.w, el.h, { radius: el.radius ?? 16 })).toDataURL("image/png"), ...pos, hyperlink: link });
        else out.addShape("rect", { ...pos, fill: { color: color("surface") }, line: { color: color("border"), width: 1 }, hyperlink: link });
        out.addText([{ text: "▶  Watch video", options: { hyperlink: link, color: color("onAccent"), bold: true } }], { x: (el.x + el.w / 2 - 105) * IN, y: (el.y + el.h / 2 - 26) * IN, w: 210 * IN, h: 52 * IN, shape: "roundRect", rectRadius: 26 * IN, fill: { color: color("accent") }, align: "center", valign: "middle", fontSize: 14, fontFace: themeFont });
      } else if (el.type === "table") {
        const rows = el.cells.map((row, ri) => row.map((t): PptxGenJS.TableCell => {
          const head = el.header && ri === 0;
          return { text: t, options: { bold: head, color: color(head ? "onAccent" : "text"), fill: { color: color(head ? "accent" : ri % 2 ? "bg" : "surface") } } };
        }));
        out.addTable(rows, {
          ...pos, colW: el.cells[0].map(() => pos.w / el.cells[0].length), rowH: el.cells.map(() => pos.h / el.cells.length),
          fontSize: +(el.size * PT).toFixed(1), fontFace: themeFont, valign: "middle", border: { type: "solid", pt: 0.75, color: color("border") },
        });
      } else if (el.type === "chart") {
        const round = el.chart === "pie" || el.chart === "doughnut";
        const kind = el.chart === "column" || el.chart === "bar" ? "bar" : el.chart;
        const data = (round ? el.series.slice(0, 1) : el.series).map((x) => ({ name: x.name, labels: el.labels, values: x.values }));
        const q = (t?: string) => (t ? `"${t.replace(/"/g, "")}"` : "");
        const format = `${q(el.prefix)}#,##0.##${q(el.suffix)}`.replace("#,##0.##", el.series.every((x) => x.values.every(Number.isInteger)) ? "#,##0" : "#,##0.0#");
        const small = el.labels.length * (el.stacked ? 1 : data.length) <= 24;
        out.addChart(kind as PptxGenJS.CHART_NAME, data, {
          ...pos, barDir: el.chart === "bar" ? "bar" : "col", barGrouping: el.stacked ? "stacked" : "clustered", barGapWidthPct: 45,
          chartColors: chartColors(el, palette, round ? el.labels.length : data.length).map(hex),
          showTitle: !!el.title, title: el.title, titleColor: color("text"), titleFontFace: fontName(palette.heading.font), titleFontSize: 16,
          showLegend: !el.hideLegend && (round || data.length > 1), legendPos: round ? "r" : "t", legendColor: color("text"), legendFontFace: themeFont, legendFontSize: 12,
          catAxisLabelColor: color("muted"), valAxisLabelColor: color("muted"), catAxisLabelFontFace: themeFont, valAxisLabelFontFace: themeFont,
          catAxisLabelFontSize: 12, valAxisLabelFontSize: 11, valAxisLabelFormatCode: format, valGridLine: el.hideGrid ? { style: "none" } : { color: color("border"), size: 0.75 }, catGridLine: { style: "none" },
          valAxisHidden: !!el.hideGrid, dataLabelFormatCode: round ? "0%" : format, dataLabelFontFace: themeFont, dataLabelFontSize: 11,
          ...(!round && { showValue: !el.hideValues && el.chart !== "radar" && el.chart !== "area" && small, dataLabelColor: color("text") }),
          ...(el.chart === "bar" && { catAxisOrientation: "maxMin" as const }),
          ...(el.chart === "line" && { lineSize: 3, lineSmooth: !!el.smooth }),
          ...(el.chart === "area" && { chartColorsOpacity: 60 }),
          ...(round && { showPercent: !el.hideValues, showValue: false, dataLabelColor: "FFFFFF", holeSize: 60 }),
        } as PptxGenJS.IChartOpts);
      } else {
        // +1: the first child of the slide is its background.
        const svg = node.children[k + 1]?.querySelector("svg");
        if (svg) out.addImage({ data: await svgToPng(svg, 256), ...pos, rotate, transparency });
      }
    }
    if (s.footer?.text || s.footer?.number) {
      const f = { y: 682 * IN, h: 20 * IN, fontSize: 10.5, fontFace: themeFont, margin: 0, color: color(s.background?.color === "accent" ? "onAccent" : s.background?.image ? "#e5e7eb" : "muted") };
      if (s.footer.text) out.addText(s.footer.text, { ...f, x: 80 * IN, w: 900 * IN });
      if (s.footer.number) out.addText(String(i + 1), { ...f, x: 1000 * IN, w: 200 * IN, align: "right" });
    }
    if (s.notes) out.addNotes(s.notes);
    progress?.(i + 1, slides.length);
  });
  return (await pptx.write({ outputType: "blob" })) as Blob;
};

/* ------------------------------------------------------------------ other formats */

const buildPdf = async (slides: DeckSlide[], theme: Theme, progress?: Progress): Promise<Blob> => {
  const { jsPDF } = await import("jspdf");
  const canvases = await toCanvases(slides, theme, 2, progress);
  const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [SLIDE_W, SLIDE_H], hotfixes: ["px_scaling"], compress: true });
  canvases.forEach((c, i) => {
    if (i) pdf.addPage([SLIDE_W, SLIDE_H], "landscape");
    pdf.addImage(c.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, SLIDE_W, SLIDE_H);
  });
  return pdf.output("blob");
};

const buildImages = async (slides: DeckSlide[], theme: Theme, progress?: Progress): Promise<Blob> => {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const canvases = await toCanvases(slides, theme, 1.5, progress);
  canvases.forEach((c, i) => zip.file(`slide-${String(i + 1).padStart(2, "0")}.png`, c.toDataURL("image/png").split(",")[1], { base64: true }));
  return zip.generateAsync({ type: "blob" });
};

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const buildHtml = async (slides: DeckSlide[], theme: Theme, title: string, progress?: Progress): Promise<Blob> => {
  const parts = await withRendered(slides, theme, async (node, i) => {
    progress?.(i + 1, slides.length);
    return `<section data-id="${escapeHtml(slides[i].id)}">${node.outerHTML}</section>`;
  });
  const fonts = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"][href*="fonts.googleapis.com"]')?.href;
  return new Blob([`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title>${fonts ? `<link rel="stylesheet" href="${escapeHtml(fonts)}">` : ""}
<style>*{box-sizing:border-box}html,body{margin:0;height:100%;background:#000;overflow:hidden}section{position:absolute;left:50%;top:50%;width:1280px;height:720px;transform-origin:0 0;opacity:0;visibility:hidden;transition:opacity .45s,visibility .45s}section.on{opacity:1;visibility:visible}[data-link]{cursor:pointer}@media print{html,body{overflow:visible;height:auto}section{position:static;transform:none!important;opacity:1;visibility:visible;break-after:page}@page{size:1280px 720px;margin:0}}</style></head>
<body>${parts.join("\n")}<script>
var s=[].slice.call(document.querySelectorAll('section')),i=0;
function show(n){i=Math.max(0,Math.min(n,s.length-1));s.forEach(function(e,k){e.className=k===i?'on':''})}
function fit(){var k=Math.min(innerWidth/1280,innerHeight/720);s.forEach(function(e){e.style.transform='scale('+k+') translate(-50%,-50%)'})}
addEventListener('resize',fit);addEventListener('click',function(e){var l=e.target.closest('[data-link]');if(l){l=l.getAttribute('data-link');if(l.indexOf('slide:')===0){var n=s.findIndex(function(x){return 'slide:'+x.getAttribute('data-id')===l});if(n>=0)show(n)}else if(/^(https?:|mailto:|tel:)/i.test(l))window.open(l,'_blank','noopener');return}show(i+(e.clientX<innerWidth/4?-1:1))});
addEventListener('keydown',function(e){if(/^(ArrowRight|ArrowDown|PageDown| |Enter)$/.test(e.key))show(i+1);if(/^(ArrowLeft|ArrowUp|PageUp|Backspace)$/.test(e.key))show(i-1)});
fit();show(0)</script></body></html>`], { type: "text/html" });
};

const EXT: Record<ExportFormat, string> = { pptx: ".pptx", pdf: ".pdf", images: "-images.zip", html: ".html" };

export const buildExport = (format: ExportFormat, slides: DeckSlide[], theme: Theme, title: string, progress?: Progress) => {
  // Hidden slides stay in the PowerPoint file, marked as hidden, as PowerPoint does.
  const shown = slides.filter((s) => !s.hidden);
  switch (format) {
    case "pptx": return buildPptx(slides, theme, title, progress);
    case "pdf": return buildPdf(shown, theme, progress);
    case "images": return buildImages(shown, theme, progress);
    case "html": return buildHtml(shown, theme, title, progress);
  }
};

export const downloadDeck = async (formats: ExportFormat[], slides: DeckSlide[], theme: Theme, title: string, progress?: Progress) => {
  const name = safeName(title);
  if (formats.length === 1) {
    save(await buildExport(formats[0], slides, theme, title, progress), name + EXT[formats[0]]);
    return;
  }
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  for (let i = 0; i < formats.length; i++) {
    zip.file(name + EXT[formats[i]], await buildExport(formats[i], slides, theme, title));
    progress?.(i + 1, formats.length);
  }
  save(await zip.generateAsync({ type: "blob" }), `${name}.zip`);
};
