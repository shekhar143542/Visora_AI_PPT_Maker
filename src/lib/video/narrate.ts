import { cutSpeech, pausesOf, phrases } from "./timing";
import { MAX_REQUEST, VOICE_RATE, type Clip, type Cue, type VoiceId } from "./types";

/** The daily allowance of the good voices is used up. */
export class VoiceLimit extends Error {}

const kept = new Map<string, Clip>();
const keyOf = (voice: string, text: string) => `${voice}|${text}`;
const tidy = (t: string) => t.replace(/[[\]]/g, "").replace(/\s+/g, " ").trim();

const fetchVoice = async (voice: string, texts: string[], signal: AbortSignal, run: string): Promise<Int16Array> => {
  for (let attempt = 0; ; attempt++) {
    let message = "The connection was lost. Your script is safe: please try again.";
    try {
      const res = await fetch("/api/video/voice", { method: "POST", headers: { "Content-Type": "application/json", "x-run": run }, body: JSON.stringify({ voice, texts }), signal });
      if (res.ok) {
        const b = await res.arrayBuffer();
        if (b.byteLength > 4000) return new Int16Array(b, 0, b.byteLength >> 1);
      } else {
        message = (await res.json().catch(() => null))?.message ?? "The voice could not read the script. Please try again.";
        if (res.status === 429) throw new VoiceLimit(message);
        if (res.status < 500) throw new Error(message);
      }
    } catch (e) { if (signal.aborted || e instanceof VoiceLimit || (e instanceof Error && e.message === message)) throw e; }
    if (attempt >= 1) throw new Error(message);
    await new Promise((r) => setTimeout(r, 5000));
    signal.throwIfAborted();
  }
};

/** Speech for every slide. What was spoken before is used again, so changing the music costs no new voice. */
export const narrate = async (say: string[], voice: VoiceId, progress: (done: number, total: number) => void, signal: AbortSignal, run = ""): Promise<(Clip | null)[]> => {
  const texts = say.map(tidy), missing = [...new Set(texts.filter((t) => t && !kept.has(keyOf(voice, t))))];
  const jobs: string[][] = [];
  for (const t of missing) {
    const last = jobs[jobs.length - 1];
    if (last && last.join("").length + t.length <= MAX_REQUEST) last.push(t); else jobs.push([t]);
  }
  progress(0, jobs.length);
  for (const [i, job] of jobs.entries()) {
    const clips = cutSpeech(await fetchVoice(voice, job, signal, run), job);
    job.forEach((t, j) => kept.set(keyOf(voice, t), clips[j]));
    progress(i + 1, jobs.length);
  }
  return texts.map((t) => (t ? kept.get(keyOf(voice, t))! : null));
};

/* ------------------------------------------------------------------ the backup voice */

const BACKUP: Record<VoiceId, string> = { Sulafat: "af_heart", Kore: "af_bella", Charon: "am_michael", Puck: "am_puck" };
const team: Worker[] = [];

const speakWith = (w: Worker, text: string, voice: string, loading: (part: number) => void, signal: AbortSignal) => new Promise<Int16Array>((done, fail) => {
  const id = Math.random();
  const end = () => { w.removeEventListener("message", hear); w.removeEventListener("error", broken); signal.removeEventListener("abort", stop); };
  // A sentence that is being spoken cannot be interrupted, so the worker is let go.
  const drop = () => { w.terminate(); const i = team.indexOf(w); if (i >= 0) team.splice(i, 1); };
  const stop = () => { end(); drop(); fail(signal.reason); };
  const broken = () => { end(); drop(); fail(new Error("The backup voice could not be started in this browser.")); };
  const hear = ({ data }: MessageEvent) => {
    if (data.loading !== undefined) loading(data.loading);
    if (data.id !== id) return;
    end();
    if (data.error || data.rate !== VOICE_RATE) { console.error("Backup voice:", data.error); fail(new Error("The backup voice could not be loaded. Please check your connection and try again.")); return; }
    done(Int16Array.from(data.pcm as Float32Array, (v) => Math.max(-1, Math.min(1, v)) * 32767));
  };
  w.addEventListener("message", hear); w.addEventListener("error", broken); signal.addEventListener("abort", stop);
  w.postMessage({ id, text, voice });
});

export const narrateHere = async (say: string[], voice: VoiceId, progress: (label: string, part: number) => void, signal: AbortSignal): Promise<(Clip | null)[]> => {
  const start = () => { const w = new Worker("/voice/worker.js", { type: "module" }); team.push(w); return w; };
  const texts = say.map(tidy), out: (Clip | null)[] = [];
  const sentencesOf = (t: string) => [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(t)].map((s) => s.segment.trim()).filter(Boolean);
  // Sentence by sentence, so the start of every sentence is known exactly, and several can be spoken at once.
  const jobs = [...new Set(texts.filter((t) => t && !kept.has(keyOf(`here-${voice}`, t))).flatMap(sentencesOf))], spoken = new Map<string, Int16Array>(), all = jobs.length;
  if (all) {
    progress("Getting the backup voice ready", 0);
    const work = async (w: Worker) => { for (let s = jobs.shift(); s; s = jobs.shift()) { spoken.set(s, await speakWith(w, s, BACKUP[voice], () => {}, signal)); progress("Recording the voice", 0.2 + 0.8 * (spoken.size / all)); } };
    // The first one downloads the voice. The others then find it in the browser's store.
    const first = team[0] ?? start(), s = jobs.shift()!;
    spoken.set(s, await speakWith(first, s, BACKUP[voice], (p) => progress("Getting the backup voice ready", p * 0.2), signal));
    progress("Recording the voice", 0.2 + 0.8 / all);
    while (team.length < Math.min(3, Math.floor((navigator.hardwareConcurrency || 2) / 2), jobs.length)) start();
    await Promise.all(team.map(work));
  }
  for (const t of texts) {
    if (!t) { out.push(null); continue; }
    const key = keyOf(`here-${voice}`, t);
    if (!kept.has(key)) {
      const parts: Int16Array[] = [], cues: Cue[] = [];
      let at = 0;
      for (const s of sentencesOf(t)) {
        const whole = spoken.get(s)!, quiet = pausesOf(whole), a = quiet[0]?.start <= 0.02 ? Math.max(0, quiet[0].end - 0.04) : 0, tail = quiet[quiet.length - 1], b = tail && tail.end >= whole.length / VOICE_RATE - 0.03 ? tail.start + 0.08 : whole.length / VOICE_RATE;
        const pcm = whole.slice(Math.round(a * VOICE_RATE), Math.round(b * VOICE_RATE)), gap = new Int16Array(Math.round(0.34 * VOICE_RATE));
        const inside = phrases(s).length > 1 ? cutSpeech(pcm, [s])[0].cues : [{ start: 0, end: pcm.length / VOICE_RATE, text: s }];
        cues.push(...inside.map((c) => ({ ...c, start: c.start + at, end: c.end + at })));
        parts.push(pcm, gap);
        at += (pcm.length + gap.length) / VOICE_RATE;
      }
      parts.pop();
      const pcm = new Int16Array(parts.reduce((n, p) => n + p.length, 0));
      let to = 0;
      for (const p of parts) { pcm.set(p, to); to += p.length; }
      kept.set(key, { pcm, cues });
    }
    out.push(kept.get(key)!);
  }
  return out;
};
