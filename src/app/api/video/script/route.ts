import { criticAccount } from "@/lib/critic/access";
import { spend, TOO_OFTEN } from "@/lib/tries";
import { GeminiError } from "@/lib/rehearsal/gemini";
import { writeScript } from "@/lib/video/script";
import { LANGUAGES, LENGTHS, MAX_SLIDES, VIDEO_LOCKED, type Length } from "@/lib/video/types";

export const maxDuration = 290;
const clip = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** Writes what the voice says on every slide. */
export async function POST(request: Request) {
  const who = await criticAccount({ locked: VIDEO_LOCKED, feature: ["video"], tryOf: "video", run: request.headers.get("x-run") ?? "" });
  if (!who.account) return Response.json({ message: who.refused }, { status: who.status });
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const slides = (Array.isArray(b?.slides) ? (b.slides as Record<string, unknown>[]) : []).slice(0, MAX_SLIDES).map((s, i) => ({
    n: i + 1, title: clip(s?.title, 200), text: clip(s?.text, 2500), notes: clip(s?.notes, 1500),
    shot: typeof s?.shot === "string" && s.shot.length < 400_000 && /^[A-Za-z0-9+/=]+$/.test(s.shot) ? s.shot : undefined,
  }));
  if (!slides.length) return Response.json({ message: "There are no slides to write about." }, { status: 400 });
  if (who.trial && !(await spend(who.account.id, "script", 6))) return Response.json({ message: TOO_OFTEN }, { status: 403 });
  const wanted = LANGUAGES.find((l) => l === b?.language) ?? LANGUAGES[0];
  try {
    return Response.json(await writeScript({ title: clip(b?.title, 200), language: wanted === LANGUAGES[0] ? "the language of the slides" : wanted, length: String(b?.length) in LENGTHS ? (b!.length as Length) : "normal", slides }));
  } catch (e) {
    const known = e instanceof GeminiError;
    if (!known) console.error("🔴 Video script failed", e);
    return Response.json({ message: known ? e.message : "The script could not be written. Please try again." }, { status: known ? e.status : 502 });
  }
}
