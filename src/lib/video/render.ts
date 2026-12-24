import type { DeckSlide } from "@/lib/deck/types";
import { SLIDE_W } from "@/lib/deck/types";
import type { Theme } from "@/lib/types";
import { mixSound } from "./music";
import { drawScene, readingTime, REVEAL, type Scene } from "./scene";
import { phrases, weigh } from "./timing";
import { VOICE_RATE, type Change, type Clip, type Cue, type Options } from "./types";

export const W = 1920, H = 1080, FPS = 30;
const LEAD = 0.55, TAIL = 0.65, SWITCH = 0.6;

export interface Input { slides: DeckSlide[]; theme: Theme; say: string[]; read: string[]; clips: (Clip | null)[]; options: Options; ownMusic?: AudioBuffer }
export interface Shot { at: number; length: number; lead: number; cues: Cue[] }
export interface Film { blob: Blob; url: string; poster: string; seconds: number; srt: string; shots: Shot[] }

/** When every slide starts, and its subtitles. */
export const plan = ({ say, read, clips }: Pick<Input, "say" | "read" | "clips">): Shot[] => {
  let at = 0;
  return say.map((text, i) => {
    const clip = clips[i], end = i === say.length - 1 ? 0.9 : 0, lead = i ? LEAD : LEAD + 0.35;
    const length = clip ? lead + clip.pcm.length / VOICE_RATE + TAIL + end : readingTime(text, read[i]) + end;
    let cues = clip?.cues ?? [];
    if (!clip && text) {
      const parts = phrases(text), all = parts.reduce((n, p) => n + weigh(p), 0) || 1;
      let t = 0;
      cues = parts.map((p) => { const len = (weigh(p) / all) * (length - lead - end - 0.3), c = { start: t, end: t + len, text: p }; t += len; return c; });
    }
    const shot = { at, length, lead, cues };
    at += length;
    return shot;
  });
};

const stamp = (s: number) => { const ms = Math.round(s * 1000), p = (n: number, l = 2) => String(n).padStart(l, "0"); return `${p(Math.floor(ms / 3_600_000))}:${p(Math.floor(ms / 60_000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
export const srtOf = (shots: Shot[]) => shots.flatMap((s) => s.cues.map((c) => ({ from: s.at + s.lead + c.start, to: s.at + s.lead + c.end, text: c.text }))).map((c, i) => `${i + 1}\n${stamp(c.from)} --> ${stamp(c.to)}\n${c.text}\n`).join("\n");

const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
type Pen = CanvasRenderingContext2D;

/** With subtitles the slide moves up a little, so the words never cover it. */
const frameOf = (subtitles: boolean) => (subtitles ? { x: (W - 1632) / 2, y: 24, w: 1632, h: 918, r: 16 } : { x: 0, y: 0, w: W, h: H, r: 0 });

const drawAt = (c: Pen, s: Scene, t: number, f: ReturnType<typeof frameOf>) => {
  if (t >= s.done) { c.drawImage(s.full, f.x, f.y, f.w, f.h); return; }
  c.drawImage(s.base, f.x, f.y, f.w, f.h);
  const k = f.w / SLIDE_W, alpha = c.globalAlpha;
  for (const p of s.pieces) {
    const e = ease((t - p.at) / REVEAL);
    if (e <= 0) continue;
    c.globalAlpha = alpha * e;
    c.drawImage(p.canvas, f.x + p.x * k, f.y + (p.y + (1 - e) * 20) * k, p.w * k, p.h * k);
  }
  c.globalAlpha = alpha;
};

const writeWords = (c: Pen, text: string, alpha: number) => {
  c.save();
  c.globalAlpha = alpha; c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle";
  let size = 40, lines: string[] = [];
  for (; size >= 26; size -= 2) {
    // Two lines need a little less height.
    c.font = `600 ${size}px Inter, "Noto Sans", system-ui, sans-serif`;
    const all = c.measureText(text).width;
    if (all <= 1560) { lines = [text]; break; }
    // Two lines of about the same length are the easiest to read.
    if (size > 36) continue;
    let best = Infinity;
    for (let i = 1; i < text.length - 1; i++) {
      if (text[i] !== " " && !/[\u3040-\u30ff\u4e00-\u9fff]/.test(text[i])) continue;
      const a = text.slice(0, i).trim(), b = text.slice(i).trim(), w = Math.max(c.measureText(a).width, c.measureText(b).width);
      if (w < best) { best = w; lines = [a, b]; }
    }
    if (best <= 1700) break;
  }
  const mid = 942 + (H - 942) / 2, gap = size * 1.24;
  lines.forEach((l, i) => c.fillText(l, W / 2, mid + (i - (lines.length - 1) / 2) * gap));
  c.restore();
};

/** Lets the page breathe. Timers are slowed down in a hidden tab, messages are not. */
const breathe = () => new Promise<void>((r) => { const m = new MessageChannel(); m.port1.onmessage = () => { m.port1.close(); r(); }; m.port2.postMessage(0); });

/** The formats this browser can write. Asked before a voice is recorded, so nothing is spent on a video that cannot be made. */
export const formats = async () => {
  const { getFirstEncodableAudioCodec, getFirstEncodableVideoCodec } = await import("mediabunny");
  const video = "VideoEncoder" in window ? await getFirstEncodableVideoCodec(["avc", "vp9", "av1"], { width: W, height: H, bitrate: 5_000_000 }) : null;
  const audio = "AudioEncoder" in window ? await getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: 2, sampleRate: 48_000, bitrate: 160_000 }) : null;
  if (!video || !audio) throw new Error("This browser cannot make videos. Please use a recent Chrome or Edge on a computer.");
  return { video, audio };
};

export const makeFilm = async (input: Input, show: HTMLCanvasElement | null, progress: (label: string, part: number) => void, signal: AbortSignal): Promise<Film> => {
  const { slides, theme, options } = input;
  const mb = await import("mediabunny");
  const { video, audio } = await formats();
  const shots = plan(input), total = shots[shots.length - 1].at + shots[shots.length - 1].length;
  const voices = shots.flatMap((s, i) => (input.clips[i] ? [{ pcm: input.clips[i]!.pcm, at: s.at + s.lead }] : []));
  const loud = voices.length > 0 || options.music !== "none";

  progress("Mixing the sound", 0.01);
  const sound = loud ? await mixSound(total, voices, options.music, input.ownMusic) : null;
  signal.throwIfAborted();

  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H }), c = canvas.getContext("2d", { alpha: false })!;
  c.imageSmoothingQuality = "high";
  await document.fonts?.load("600 40px Inter").catch(() => {});
  const target = new mb.BufferTarget(), output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const pictures = new mb.CanvasSource(canvas, { codec: video, bitrate: 5_000_000, keyFrameInterval: 3 });
  output.addVideoTrack(pictures, { frameRate: FPS });
  const track = sound ? new mb.AudioBufferSource({ codec: audio, bitrate: 160_000 }) : null;
  if (track) output.addAudioTrack(track);
  const f = frameOf(options.subtitles), k = f.w / SLIDE_W;
  let poster = "";
  try {
    await output.start();
    let sent = 0;
    // The sound goes in step with the pictures, so the file is well ordered and little is held in memory.
    const sendSound = async (until: number) => {
      while (track && sound && sent < sound.length && sent / 48_000 < until) {
        const n = Math.min(48_000, sound.length - sent), b = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: 48_000 });
        for (let ch = 0; ch < 2; ch++) b.copyToChannel(sound.getChannelData(ch).subarray(sent, sent + n), ch);
        await track.add(b);
        sent += n;
      }
    };
    const sceneOf = (i: number) => drawScene(slides[i], theme, k, options.animate, shots[i].cues, shots[i].lead, shots[i].length);
    let before: Scene | null = null, scene = await sceneOf(0), at = 0;
    const frames = Math.round(total * FPS);
    for (let n = 0; n < frames; n++) {
      signal.throwIfAborted();
      const t = n / FPS;
      while (at < shots.length - 1 && t >= shots[at + 1].at) { before = scene; scene = await sceneOf(++at); }
      const s = shots[at], local = t - s.at, change: Change = options.change;
      c.globalAlpha = 1; c.fillStyle = "#0b0d12"; c.fillRect(0, 0, W, H);
      c.save();
      if (f.r) { c.beginPath(); c.roundRect(f.x, f.y, f.w, f.h, f.r); c.clip(); }
      const x = before && change !== "none" ? Math.min(1, local / SWITCH) : 1;
      if (x < 1 && before) {
        const e = x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
        if (change === "slide") {
          c.save(); c.translate(-e * f.w, 0); drawAt(c, before, 1e6, f); c.restore();
          c.save(); c.translate((1 - e) * f.w, 0); drawAt(c, scene, local, f); c.restore();
        } else {
          const z = change === "zoom" ? 1 + 0.12 * e : 1, y = change === "zoom" ? 0.92 + 0.08 * e : 1, mx = f.x + f.w / 2, my = f.y + f.h / 2;
          c.save(); c.translate(mx, my); c.scale(z, z); c.translate(-mx, -my); drawAt(c, before, 1e6, f); c.restore();
          c.save(); c.globalAlpha = e; c.translate(mx, my); c.scale(y, y); c.translate(-mx, -my); drawAt(c, scene, local, f); c.restore();
        }
      } else drawAt(c, scene, local, f);
      c.restore();
      if (options.subtitles) {
        const cue = s.cues.find((q) => local - s.lead >= q.start - 0.05 && local - s.lead < q.end + 0.12) ?? null;
        if (cue) writeWords(c, cue.text, Math.min(1, (local - s.lead - cue.start + 0.05) / 0.12));
      }
      const dark = Math.max(1 - t / 0.5, 1 - (total - t) / 0.7, 0);
      if (dark > 0) { c.globalAlpha = Math.min(1, dark); c.fillStyle = "#0b0d12"; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
      if (!poster && t >= Math.min(shots[0].length - 0.8, scene.done + 0.1)) poster = canvas.toDataURL("image/jpeg", 0.85);
      await sendSound(t + 1.5);
      await pictures.add(t, 1 / FPS);
      if (n % 10 === 0) {
        if (show) { show.getContext("2d")!.drawImage(canvas, 0, 0, show.width, show.height); }
        progress(`Slide ${at + 1} of ${shots.length}`, 0.03 + 0.96 * (n / frames));
        await breathe();
      }
    }
    await sendSound(Infinity);
    progress("Finishing the file", 0.995);
    await output.finalize();
  } catch (e) { await output.cancel().catch(() => {}); throw e; }
  const blob = new Blob([target.buffer!], { type: "video/mp4" });
  return { blob, url: URL.createObjectURL(blob), poster, seconds: total, srt: srtOf(shots), shots };
};
