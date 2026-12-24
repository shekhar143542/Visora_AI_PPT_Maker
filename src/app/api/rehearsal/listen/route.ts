import { criticAccount } from "@/lib/critic/access";
import { GeminiError, listen } from "@/lib/rehearsal/gemini";
import { REHEARSAL_LOCKED } from "@/lib/rehearsal/locked";
import { spend, TOO_OFTEN } from "@/lib/tries";

export const maxDuration = 130;

/** Writes down what was said on one slide. The sound is passed on to Gemini and not kept. */
export async function POST(request: Request) {
  const who = await criticAccount({ locked: REHEARSAL_LOCKED, feature: ["rehearsal"], tryOf: "rehearsal", run: request.headers.get("x-run") ?? "" });
  if (!who.account) return Response.json({ message: who.refused }, { status: who.status });
  const wav = Buffer.from(await request.arrayBuffer());
  if (wav.length < 2000 || wav.length > 4_300_000 || wav.toString("latin1", 0, 4) !== "RIFF" || wav.toString("latin1", 8, 12) !== "WAVE") return Response.json({ message: "This recording cannot be read." }, { status: 400 });
  if (who.trial && !(await spend(who.account.id, "listen", 200))) return Response.json({ message: TOO_OFTEN }, { status: 403 });
  // Never more speech than the recording is long: 32,000 bytes are one second.
  const voiced = Math.min(wav.length / 32_000, Math.max(0, Number(new URL(request.url).searchParams.get("voiced")) || 0));
  try {
    return Response.json(await listen(wav, voiced));
  } catch (e) {
    const known = e instanceof GeminiError;
    if (!known) console.error("🔴 Rehearsal listening failed", e);
    return Response.json({ message: known ? e.message : "The recording could not be written down. Please try again." }, { status: known ? e.status : 502 });
  }
}
