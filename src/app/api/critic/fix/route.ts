import { aiErrorMessage, createImage } from "@/lib/deck/ai";
import { criticAccount, safeShot } from "@/lib/critic/access";
import { fixTexts, redesign } from "@/lib/critic/ai";
import type { SlideSpec } from "@/lib/deck/spec";

export const maxDuration = 300;

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const strings = (v: unknown, count: number, max: number) => (Array.isArray(v) ? v.slice(0, count).map((t) => clip(t, max)) : []);

/** Improves one slide. Answers 422 when no safe improvement was found, so the page keeps the original. */
export async function POST(request: Request) {
  const who = await criticAccount();
  if (!who.account) return Response.json({ message: who.refused }, { status: who.status });
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const nothing = () => Response.json({ message: "There is nothing to fix." }, { status: 400 });
  if (!b) return nothing();
  const deck = clip(b.deck, 200), about = clip(b.about, 6000);
  const problems = strings(b.problems, 14, 900).filter(Boolean);
  const texts = strings(b.texts, 90, 3000);
  try {
    if (b.kind === "picture") {
      const prompt = clip(b.prompt, 600).trim();
      return prompt ? Response.json({ src: await createImage(prompt, b.portrait === true, request.signal) }) : nothing();
    }
    if (b.kind === "texts") {
      if (!problems.length || !texts.some((t) => t.trim())) return nothing();
      const title = Number.isInteger(b.title) && (b.title as number) >= 0 && (b.title as number) < texts.length ? (b.title as number) : undefined;
      return Response.json({ texts: await fixTexts(texts, title, problems, deck, about, safeShot(b.shot)) });
    }
    if (b.kind === "redesign") {
      const shot = safeShot(b.shot);
      if (!shot && !texts.some((t) => t.trim())) return nothing();
      const chart = b.chart as SlideSpec["chart"];
      const table = b.table as string[][] | undefined;
      if (JSON.stringify([chart ?? 0, table ?? 0]).length > 40_000) return nothing();
      return Response.json(await redesign({
        deck, about, problems, texts, shot, n: Math.max(1, Math.floor(Number(b.n)) || 1), total: Math.max(1, Math.floor(Number(b.total)) || 1), outline: strings(b.outline, 60, 160), split: b.split === true,
        pictures: (Array.isArray(b.pictures) ? (b.pictures as Record<string, unknown>[]) : []).slice(0, 6).map((p) => ({ id: clip(p?.id, 12), keep: true, diagram: p?.diagram === true, wide: p?.wide === true, caption: clip(p?.caption, 120) })),
        ...(chart && Array.isArray(chart.labels) && Array.isArray(chart.series) && { chart }), ...(Array.isArray(table) && table.length && table.every(Array.isArray) && { table }),
      }));
    }
    return nothing();
  } catch (e) {
    const rejected = e instanceof Error && e.message.startsWith("fix rejected");
    console.error(rejected ? "Critic:" : "🔴 Critic fix failed", rejected ? e.message : e);
    return Response.json({ message: rejected ? "No safe improvement was found, so this slide was left as it is." : aiErrorMessage(e) }, { status: rejected ? 422 : 502 });
  }
}
