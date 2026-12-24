import { remember } from "@/lib/access";
import { criticAccount } from "@/lib/critic/access";
import { giveTryBack, spend, takeTry, TOO_OFTEN } from "@/lib/tries";
import { GeminiError } from "@/lib/rehearsal/gemini";
import { MAX_REQUEST, MAX_SAY, VIDEO_LOCKED, VOICES } from "@/lib/video/types";
import { speak } from "@/lib/video/voice";

export const maxDuration = 290;

/** Reads the narration of a few slides aloud. Nothing is kept. */
export async function POST(request: Request) {
  const run = request.headers.get("x-run") ?? "";
  const who = await criticAccount({ locked: VIDEO_LOCKED, feature: ["video"], tryOf: "video", run });
  if (!who.account) return Response.json({ message: who.refused }, { status: who.status });
  const b = (await request.json().catch(() => null)) as { voice?: string; texts?: unknown } | null;
  const voice = VOICES.find((v) => v.id === b?.voice);
  // Square brackets are orders to the voice, so they never come from the user.
  const texts = (Array.isArray(b?.texts) ? b.texts : []).map((t) => (typeof t === "string" ? t.replace(/[[\]]/g, "").replace(/\s+/g, " ").trim() : ""));
  if (!voice || !texts.length || texts.some((t) => !t || t.length > MAX_SAY) || texts.join("").length > MAX_REQUEST) return Response.json({ message: "This script cannot be read aloud." }, { status: 400 });
  if (who.trial && !(await takeTry(who.account.id, "video", run))) return Response.json({ message: VIDEO_LOCKED }, { status: 403 });
  if (who.trial && !(await spend(who.account.id, "voice", 40))) return Response.json({ message: TOO_OFTEN }, { status: 403 });
  try {
    const pcm = await speak(texts, voice.id);
    if (who.trial && !(await spend(who.account.id, `video:${run}`, 12))) return Response.json({ message: TOO_OFTEN }, { status: 403 });
    await remember(who.account.id, "video");
    let at = 0;
    // Sent in pieces: hosts limit the size of an answer that is sent at once.
    return new Response(new ReadableStream<Uint8Array>({ pull(c) { if (at >= pcm.length) { c.close(); return; } c.enqueue(new Uint8Array(pcm.subarray(at, at + 65_536))); at += 65_536; } }), { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
  } catch (e) {
    if (who.trial) await giveTryBack(who.account.id, "video", run);
    const known = e instanceof GeminiError;
    if (!known) console.error("🔴 Video voice failed", e);
    return Response.json({ message: known ? e.message : "The voice could not read the script. Please try again." }, { status: known ? e.status : 502 });
  }
}
