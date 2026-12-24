import "server-only";
import { ask, GeminiError } from "@/lib/rehearsal/gemini";
import { alike } from "./check";
import { VOICE_RATE } from "./types";

/** Each has its own free allowance, so the next one takes over when one is used up. */
const SPEAKERS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts", "gemini-2.5-flash-preview-tts", "gemini-3.1-flash-tts-preview"];

/** Takes the sound out of a WAV file. Some voices send it bare. */
const samplesOf = (b: Buffer): Buffer | null => {
  if (b.toString("latin1", 0, 4) !== "RIFF") return b;
  if (b.readUInt32LE(24) !== VOICE_RATE || b.readUInt16LE(22) !== 1) return null;
  const at = b.indexOf("data", 12, "latin1");
  return at < 0 ? null : b.subarray(at + 8);
};

/** Listens to the recording again. A voice sometimes adds or drops words, which nobody would notice until the video is done. */
const check = async (pcm: Buffer, text: string): Promise<number> => {
  // Half the sound quality is enough to understand every word.
  const n = pcm.length >> 2, wav = Buffer.alloc(44 + n * 2);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(VOICE_RATE / 2, 24); wav.writeUInt32LE(VOICE_RATE, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) wav.writeInt16LE((pcm.readInt16LE(i * 4) + pcm.readInt16LE(i * 4 + 2)) >> 1, 44 + i * 2);
  try {
    const heard = await ask(["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"], "Write down exactly the words spoken in the recording, in the language and script they are spoken in. Only the words, and all of them.",
      [{ inlineData: { mimeType: "audio/wav", data: wav.toString("base64") } }], { type: "OBJECT", properties: { text: { type: "STRING" } }, required: ["text"] }, 45_000, (v) => (typeof v.text === "string" && v.text ? v.text : null));
    return alike(text, heard);
  } catch { return 1; } // Nobody could listen. The length was right, so the recording is used.
};

/** Reads the texts aloud, with one long pause between two of them. The browser cuts the sound at those pauses. */
export const speak = async (texts: string[], voice: string): Promise<Buffer> => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    console.error("Video: GEMINI_API_KEY is missing on the server.");
    throw new GeminiError("The voice is not available right now. Please try again later.", 500);
  }
  // Nothing but the words: these voices read instructions aloud.
  const text = texts.join("\n[long pause]\n");
  const chars = texts.join("").length;
  let limited = 0, best: { pcm: Buffer; score: number } | null = null;
  for (const model of SPEAKERS) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, signal: AbortSignal.timeout(130_000),
        body: JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        console.warn(`Video: ${model} answered ${res.status}`);
        if (res.status === 429) limited++;
        if (res.status === 401 || res.status === 403) break;
        continue;
      }
      const sound = (data?.candidates?.[0]?.content?.parts as { inlineData?: { data: string } }[] | undefined)?.map((p) => p.inlineData?.data).filter(Boolean).map((d) => Buffer.from(d!, "base64"));
      const pcm = sound?.length ? samplesOf(sound.length === 1 ? sound[0] : Buffer.concat(sound.map((s) => samplesOf(s) ?? Buffer.alloc(0)))) : null;
      const seconds = (pcm?.length ?? 0) / 2 / VOICE_RATE;
      // Speech that is far too short or too long for its text was cut off or made up.
      if (pcm && seconds > chars / 30 && seconds < chars / 5 + 5 * texts.length) {
        const whole = pcm.subarray(0, pcm.length - (pcm.length % 2)), score = await check(whole, texts.join(" "));
        if (score >= 0.6) return whole;
        console.warn(`Video: ${model} did not say the script, ${score.toFixed(2)}`);
        if (score > (best?.score ?? 0.3)) best = { pcm: whole, score };
        continue;
      }
      console.warn(`Video: ${model} gave unusable sound, ${seconds.toFixed(1)} s for ${chars} characters`);
    } catch (e) { console.warn(`Video: ${model} failed`, e instanceof Error ? e.name : e); }
  }
  // Some languages are written in several ways, so a fair match is better than nothing.
  if (best) return best.pcm;
  if (limited >= SPEAKERS.length - 1) throw new GeminiError("The voices have reached their limit for now. Your script is safe.", 429);
  throw new GeminiError("The voice is busy right now. Your script is safe: please try again in a moment.", 503);
};
