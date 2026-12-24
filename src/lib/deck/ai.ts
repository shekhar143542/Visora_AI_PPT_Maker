import OpenAI from "openai";
import { PREMIUM_PICTURES } from "@/lib/plan";
import { LAYOUTS, normalizeSpec, type SlideSpec } from "./spec";
import { ICON_NAMES } from "./iconNames";

/** Server only. The AI decides what each slide says; layouts.ts decides how it looks. */

export const TEXT_MODEL = "gpt-4o-2024-11-20";
const IMAGE_MODEL = "gpt-image-2";
export const MAX_IMAGES = PREMIUM_PICTURES;

const SYSTEM = `You are an expert presentation writer. You write the content of slides; a design system turns it into visuals.
Return one JSON object: {"slides": [...]}. Each slide has "layout" plus only the fields that layout uses.

LAYOUTS (${LAYOUTS.join(", ")})
- title: title, subtitle, imagePrompt. The opening slide only.
- section: title, subtitle. A chapter divider, for decks longer than 8 slides.
- bullets: title, bullets (3-6). Set "numbered": true for ordered steps.
- text: title, body (2-4 sentences).
- image-left / image-right: title, body or bullets (2-4), imagePrompt.
- image-full: title, subtitle, imagePrompt. One bold statement.
- columns: title, items (2-3) each with title and text or bullets.
- cards: title, items (3-6) each with title, text, icon.
- images: title, items (2-4) each with title, text, imagePrompt.
- stats: title, items (2-4) each with value (such as "73%"), title, text.
- process: title, items (3-5) each with title, text. Ordered steps.
- timeline: title, items (3-6) each with value (a date or period), title, text.
- comparison: title, items (exactly 2) each with title, bullets.
- quote: quote, author.
- table: title, table (array of rows, first row is the header, at most 5 columns and 7 rows).
- chart: title, body, chart {type: column|bar|line|area|pie|doughnut, labels: string[], series: [{name, values: number[]}]}.
- closing: title, subtitle. The last slide only.

WRITING
- Titles state the point in at most 9 words.
- Bullets are at most 14 words. Card and column text is 12-28 words. Be specific to the topic, never generic filler.
- No markdown, no emoji, no placeholders such as "Lorem" or "[insert]".
- If the outline contains numbers or data from the user, use exactly those numbers, and show them in a chart, table or stats slide.
- Never add a year, place or name that was not given.
- Never invent precise statistics, quotes or sources. Use stats, chart and quote only for facts that are widely known and that you are confident about. Otherwise choose another layout.
- Every slide has "notes": 2-3 sentences for the speaker.
- Write in the language of the outline.

DESIGN
- Vary the layouts. Never use the same layout on two slides in a row, and use at least 5 different layouts in a deck of 7 or more.
- Pick the layout that fits the content: steps are a process, dates are a timeline, two options are a comparison.
- Use imagePrompt on about half of the slides, at most ${MAX_IMAGES} in total. Describe one concrete photographic scene with no text in it.
- icon is one of: ${ICON_NAMES.join(", ")}.`;

export const openai = () => new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/** The AI's answer as it is being written, piece by piece. */
export const streamSlides = async function* (title: string, outlines: string[], signal: AbortSignal, pictures = MAX_IMAGES): AsyncGenerator<string> {
  const stream = await openai().chat.completions.create({
    model: TEXT_MODEL,
    response_format: { type: "json_object" },
    temperature: 0.6,
    max_tokens: 14000,
    stream: true,
    messages: [
      {
        role: "system",
        content: `${pictures < MAX_IMAGES ? SYSTEM.replace(/- Use imagePrompt on about[^\n]*\n/, `- Only ${pictures} slides may have a picture, and the title slide is one of them. Never use the "images" layout. Every other slide uses a layout without a picture. For each picture, imagePrompt describes one concrete photographic scene with no text in it.\n`) : SYSTEM}

ORDER OF FIELDS
People watch the slides appear while you write. In every slide write "layout" first, then "count" (how many items or bullets the slide will have, when it has any), then the title, then the other visible fields in reading order, then "imagePrompt", and "notes" last.`,
      },
      {
        role: "user",
        content: `Presentation: ${title}\n\nWrite exactly ${outlines.length} slides, one for each outline item, in this order:\n${outlines.map((o, i) => `${i + 1}. ${o}`).join("\n")}`,
      },
    ],
  }, { signal });
  for await (const part of stream) {
    const d = part.choices[0]?.delta?.content;
    if (d) yield d;
  }
};

const jsonCall = async (system: string, user: string, max_tokens = 3000): Promise<Record<string, unknown>> => {
  const res = await openai().chat.completions.create({
    model: TEXT_MODEL, response_format: { type: "json_object" }, temperature: 0.5, max_tokens,
    messages: [{ role: "system", content: system }, { role: "user", content: user }],
  });
  return JSON.parse(res.choices[0]?.message?.content ?? "{}") as Record<string, unknown>;
};

/** The slide format, for prompts about a single slide. */
export const ONE = SYSTEM.replace(/^[\s\S]*?LAYOUTS/, "LAYOUTS").replace(/- Vary the layouts[^\n]*\n/, "").replace(/- Use imagePrompt on about[^\n]*\n/, "- Give imagePrompt only for layouts that show a picture. Describe one concrete photographic scene with no text in it.\n");

/** Apply an instruction such as "make it shorter" to one slide. */
export const editSlideSpec = async (spec: SlideSpec, instruction: string, deckTitle: string): Promise<SlideSpec> => {
  const { image: _image, ...rest } = spec;
  const out = await jsonCall(
    `You edit one slide of a presentation. Return the whole slide as one JSON object with the same fields. Follow the user's instruction and change nothing else. Keep the layout unless the instruction asks for another one or needs one. Never change numbers, names or facts unless asked.\n\n${ONE}`,
    `Presentation: ${deckTitle}\n\nSlide:\n${JSON.stringify(rest)}\n\nInstruction: ${instruction}`
  );
  const slide = (out.slide ?? out) as Record<string, unknown>;
  const next = normalizeSpec(slide);
  // The data belongs to the user. Only an instruction about data may touch it.
  if (spec.chart && next.chart && JSON.stringify(next.chart.series) === JSON.stringify(spec.chart.series)) next.chart = spec.chart;
  return next;
};

export const writeOneSlide = async (request: string, deckTitle: string, titles: string[]): Promise<SlideSpec> => {
  const out = await jsonCall(
    `You add one slide to a presentation. Return it as one JSON object. Do not repeat what other slides already cover. If the user gives data, use exactly that data.\n\n${ONE}`,
    `Presentation: ${deckTitle}\nOther slides: ${titles.filter(Boolean).join(" | ").slice(0, 1500)}\n\nNew slide: ${request}`
  );
  return normalizeSpec(out.slide ?? out);
};

/** Hide a template's example figures, so the AI cannot pass them off as the user's. "Q1" and "Week 4" stay. */
export const maskNumbers = <T,>(value: T): T => {
  if (typeof value === "string")
    return value.replace(/\d[\d,.]*\d|\d(?=\s?[%xKMBh]\b|\s?%)|(?<=[$€£₹])\d/g, "00") as T;
  if (typeof value === "number") return 0 as T;
  if (Array.isArray(value)) return value.map(maskNumbers) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === "layout" || k === "type" ? v : maskNumbers(v)])) as T;
  return value;
};

/** Rewrite a template for the user's own topic. Layouts and pictures stay as designed. */
export const personaliseSpecs = async (specs: SlideSpec[], templateName: string, topic: string): Promise<SlideSpec[]> => {
  const plain = specs.map(({ image: _image, imagePrompt: _prompt, items, ...s }) => ({ ...s, items: items?.map(({ image: _i, imagePrompt: _p, ...i }) => i) }));
  const out = await jsonCall(
    `You adapt a presentation template to a user's topic. You get the template's slides as JSON and return {"slides": [...]} with exactly the same number of slides, in the same order, each with the same "layout" and the same fields. Replace all wording with specific content about the topic. Keep a similar length for every text and the same number of items, so it still fits the design. Use numbers from the user when given. Numbers shown as 00 or 0 are blanks. Fill one in only when the user gave that figure or it follows directly from the user's figures by simple arithmetic. Otherwise leave it as 00, and leave chart values at 0. Change the labels to what the user can fill in. Name the topic in the first slide's title. Never invent facts, names or quotes; for a quote slide write a short original statement and use "Key message" as the author. Add "notes" with 1-2 sentences for the speaker.\n\n${ONE}`,
    `Template: ${templateName}\nTopic and details from the user: ${topic}\n\nSlides:\n${JSON.stringify(maskNumbers(plain))}`, 9000
  );
  if (!Array.isArray(out.slides) || out.slides.length !== specs.length) throw new Error("The AI did not return any slides.");
  return out.slides.map((raw, i) => {
    const s = normalizeSpec(raw);
    const was = specs[i];
    // No data from the user: show the example chart, clearly labelled as one.
    if (s.chart && s.chart.series.every((x) => x.values.every((v) => v === 0)) && was.chart) s.chart = { ...was.chart, origin: "sample" };
    else if (s.chart) s.chart = { ...s.chart, series: s.chart.series.filter((x) => x.values.some((v) => v !== 0)) };
    return { ...s, image: was.image, items: s.items?.map((it, k) => ({ ...it, image: was.items?.[k]?.image })) };
  });
};

/** Edit several texts at once, so a slide keeps its design while its words change. */
export const rewriteTexts = async (texts: string[], instruction: string): Promise<string[]> => {
  const out = await jsonCall(
    'You edit the texts of one presentation slide. You get a JSON array of texts and return a JSON object {"texts": [...]} with the same number of texts in the same order. Edit only the wording, as the instruction says. Keep line breaks inside a text, numbers, names and short labels such as dates. Keep titles short. Keep the language unless asked to translate. Never add facts.',
    `Texts:\n${JSON.stringify(texts)}\n\nInstruction: ${instruction}`, 6000
  );
  if (!Array.isArray(out.texts) || out.texts.length !== texts.length || out.texts.some((t) => typeof t !== "string")) throw new Error("The AI did not return any text.");
  return (out.texts as string[]).map((t, i) => t.trim() || texts[i]);
};

/** Generated image links from OpenAI do not last, so every picture is copied to Uploadcare. */
const store = async (bytes: Uint8Array, type: string): Promise<string> => {
  const key = process.env.NEXT_PUBLIC_UPLOADCARE_PUB_KEY;
  if (!key) throw new Error("NEXT_PUBLIC_UPLOADCARE_PUB_KEY is not set");
  const form = new FormData();
  form.set("UPLOADCARE_PUB_KEY", key);
  form.set("UPLOADCARE_STORE", process.env.UPLOADCARE_STORE ?? "1");
  form.set("file", new Blob([bytes as unknown as BlobPart], { type }), "slide.jpg");
  const res = await fetch("https://upload.uploadcare.com/base/", { method: "POST", body: form });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.file) throw new Error(`Uploadcare upload failed (${res.status})`);
  return `https://ucarecdn.com/${data.file}/`;
};

export const createImage = async (prompt: string, portrait = false, signal?: AbortSignal): Promise<string> => {
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(120_000)]) : AbortSignal.timeout(120_000),
    body: JSON.stringify({
      model: IMAGE_MODEL,
      prompt: `Professional editorial photograph for a presentation slide. ${prompt.slice(0, 900)}. Natural light, clean composition, no text, no logos, no watermarks.`,
      size: portrait ? "1024x1536" : "1536x1024",
      quality: "low",
      output_format: "jpeg",
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message ?? `Image request failed (${res.status})`);
  return store(Uint8Array.from(Buffer.from(data.data[0].b64_json, "base64")), "image/jpeg");
};

/** Fill in the pictures. One that fails stays empty and the slide shows a tidy placeholder. */
export const illustrate = async (specs: SlideSpec[]) => {
  const jobs: { prompt: string; portrait: boolean; set: (src: string) => void }[] = [];
  specs.forEach((s) => {
    if (s.imagePrompt && ["title", "image-left", "image-right", "image-full"].includes(s.layout))
      jobs.push({ prompt: s.imagePrompt, portrait: s.layout !== "image-full", set: (src) => { s.image = src; } });
    if (s.layout === "images") s.items?.forEach((i) => { if (i.imagePrompt) jobs.push({ prompt: i.imagePrompt, portrait: false, set: (src) => { i.image = src; } }); });
  });
  await Promise.all(jobs.slice(0, MAX_IMAGES + 2).map(async (j) => {
    try {
      j.set(await createImage(j.prompt, j.portrait));
    } catch (e) {
      console.error("Slide image failed:", e instanceof Error ? e.message : e);
    }
  }));
  return specs;
};

/** A message the user can act on. */
export const aiErrorMessage = (e: unknown): string => {
  const { status, message = "" } = (e ?? {}) as { status?: number; message?: string };
  if (/no credits|quota|billing/i.test(message)) return "Your OpenAI account has no credits left. Add credits at platform.openai.com, then try again.";
  if (status === 401) return "Your OpenAI key was not accepted. Check OPENAI_API_KEY in .env.";
  if (status === 429) return "OpenAI is busy right now. Wait a minute and try again.";
  if (/too long|did not return/.test(message)) return message;
  return "The AI could not finish. Please try again.";
};
