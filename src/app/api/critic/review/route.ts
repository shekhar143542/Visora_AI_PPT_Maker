import { remember } from "@/lib/access";
import { aiErrorMessage } from "@/lib/deck/ai";
import { criticAccount, safeShot } from "@/lib/critic/access";
import { reviewFlow, reviewSlide } from "@/lib/critic/ai";

export const maxDuration = 120;

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const spot = (v: Record<string, unknown>) => ({ id: clip(v?.id, 12), x: num(v?.x), y: num(v?.y), w: num(v?.w), h: num(v?.h) });
const rows = (v: unknown, max: number) => (Array.isArray(v) ? (v as Record<string, unknown>[]).slice(0, max) : []);

/** Reviews one slide, or the presentation as a whole. The page calls this several times side by side. */
export async function POST(request: Request) {
  const who = await criticAccount();
  if (!who.account) return Response.json({ message: who.refused }, { status: who.status });
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return Response.json({ message: "There is nothing to review." }, { status: 400 });
  const deck = clip(b.deck, 200);
  try {
    if (b.kind === "flow") {
      // Every review asks for this once.
      await remember(who.account.id, "critic");
      const slides = rows(b.slides, 180).map((s) => ({ id: clip(s?.id, 80), n: Math.floor(num(s?.n)), text: clip(s?.text, 320) }));
      return slides.length ? Response.json(await reviewFlow(deck, slides, safeShot(b.sheet))) : Response.json({ findings: [] });
    }
    const s = (b.slide ?? {}) as Record<string, unknown>;
    const shot = safeShot(s.shot);
    const texts = rows(s.texts, 90).map((t) => ({ ...spot(t), text: clip(t?.text, 3000), size: num(t?.size) }));
    if (!shot && !texts.length) return Response.json({ message: "There is nothing to review." }, { status: 400 });
    return Response.json(await reviewSlide(deck, { id: clip(s.id, 80), n: Math.max(1, Math.floor(num(s.n))), total: Math.max(1, Math.floor(num(s.total))), texts, images: rows(s.images, 12).map(spot), data: clip(s.data, 4000), notes: clip(s.notes, 600), shot }));
  } catch (e) {
    console.error("🔴 Critic review failed", e);
    return Response.json({ message: aiErrorMessage(e) }, { status: 502 });
  }
}
