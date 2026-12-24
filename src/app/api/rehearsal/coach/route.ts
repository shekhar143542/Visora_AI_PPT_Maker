import { remember } from "@/lib/access";
import { criticAccount } from "@/lib/critic/access";
import { coach, GeminiError } from "@/lib/rehearsal/gemini";
import { REHEARSAL_LOCKED } from "@/lib/rehearsal/locked";
import { giveTryBack, spend, takeTry, TOO_OFTEN } from "@/lib/tries";

export const maxDuration = 240;
const clip = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** Judges what was said against what is on the slides. */
export async function POST(request: Request) {
  const run = request.headers.get("x-run") ?? "";
  const who = await criticAccount({ locked: REHEARSAL_LOCKED, feature: ["rehearsal"], tryOf: "rehearsal", run });
  if (!who.account) return Response.json({ message: who.refused }, { status: who.status });
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const slides = (Array.isArray(b?.slides) ? (b.slides as Record<string, unknown>[]) : []).slice(0, 60).map((s) => ({ n: Math.max(1, Math.floor(Number(s?.n)) || 1), title: clip(s?.title, 200), text: clip(s?.text, 2500), said: clip(s?.said, 12_000) }));
  if (!slides.some((s) => s.said.trim())) return Response.json({ message: "There is no speech to judge." }, { status: 400 });
  if (who.trial && !(await takeTry(who.account.id, "rehearsal", run))) return Response.json({ message: REHEARSAL_LOCKED }, { status: 403 });
  try {
    await remember(who.account.id, "rehearsal");
    const report = await coach({ title: clip(b?.title, 200), total: Math.max(slides.length, Math.floor(Number(b?.total)) || 0), slides });
    // The same recording may be judged again when the answer got lost on the way.
    if (who.trial && !(await spend(who.account.id, `rehearsal:${run}`, 3))) return Response.json({ message: TOO_OFTEN }, { status: 403 });
    return Response.json(report);
  } catch (e) {
    if (who.trial) await giveTryBack(who.account.id, "rehearsal", run);
    const known = e instanceof GeminiError;
    if (!known) console.error("🔴 Rehearsal coaching failed", e);
    return Response.json({ message: known ? e.message : "The report could not be written. Please try again." }, { status: known ? e.status : 502 });
  }
}
