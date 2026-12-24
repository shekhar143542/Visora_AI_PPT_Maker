import type { Music } from "./types";

/** The music is played by the browser itself, note by note, so there are no rights to clear. */
const RATE = 48_000;
const MOODS = {
  calm: { beat: 60 / 66, chords: [[48, 64, 67, 71, 74], [45, 60, 64, 67, 72], [41, 60, 65, 69, 72], [43, 59, 62, 67, 74]], tune: [0, 2, 1, 3], step: 1, soft: 900, drum: false },
  bright: { beat: 60 / 100, chords: [[50, 62, 66, 69, 74], [45, 61, 64, 69, 73], [47, 62, 66, 71, 74], [43, 62, 67, 71, 74]], tune: [0, 1, 2, 3, 2, 1, 3, 2], step: 0.5, soft: 1700, drum: true },
  focus: { beat: 60 / 84, chords: [[40, 59, 64, 67, 71], [36, 60, 64, 67, 72], [43, 59, 62, 67, 71], [38, 57, 62, 66, 69]], tune: [0, 2, 3, 2], step: 0.5, soft: 1100, drum: false },
};
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

export const composeLoop = async (mood: keyof typeof MOODS): Promise<AudioBuffer> => {
  const m = MOODS[mood], bar = m.beat * 4, loop = bar * m.chords.length * 2;
  // Two rounds are played and the second is kept, so the echo of the end is heard at the start.
  const c = new OfflineAudioContext(2, Math.ceil(loop * 2 * RATE), RATE);
  const out = c.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 3; out.connect(c.destination);
  const hall = c.createConvolver(), tail = c.createBuffer(2, RATE * 3, RATE);
  for (let ch = 0; ch < 2; ch++) { const d = tail.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2; }
  hall.buffer = tail;
  const wet = c.createGain(); wet.gain.value = 0.32; hall.connect(wet).connect(out);
  const note = (type: OscillatorType, n: number, at: number, len: number, loud: number, rise: number, cut: number, pan: number, off = 0) => {
    const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner();
    o.type = type; o.frequency.value = hz(n); o.detune.value = off; f.type = "lowpass"; f.frequency.value = cut; p.pan.value = pan;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + rise);
    if (rise > 0.1) { g.gain.setValueAtTime(loud, at + Math.max(rise, len - rise)); g.gain.linearRampToValueAtTime(0.0001, at + len + rise * 0.6); } else g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(f).connect(g).connect(p); p.connect(out); p.connect(hall);
    o.start(at); o.stop(at + len + rise);
  };
  for (let b = 0; b < m.chords.length * 4; b++) {
    const at = b * bar, [bass, ...up] = m.chords[b % m.chords.length];
    up.forEach((n, i) => { note("sawtooth", n, at, bar, 0.022, bar * 0.28, m.soft, (i - 1.5) * 0.35, -6); note("triangle", n, at, bar, 0.04, bar * 0.28, m.soft, (1.5 - i) * 0.35, 6); });
    note("sine", bass, at, bar * 0.95, 0.16, 0.06, 500, 0);
    for (let s = 0; s * m.step < 4; s++) {
      const n = up[m.tune[s % m.tune.length]] + 12, soft = s % 4 === 0 ? 1 : 0.62;
      // Every second phrase leaves room, so the tune does not tire the listener.
      if (b % 4 === 3 && s * m.step >= 2) continue;
      note("sine", n, at + s * m.step * m.beat, m.beat * 1.7, 0.062 * soft, 0.012, 5000, s % 2 ? 0.35 : -0.35); note("triangle", n + 12, at + s * m.step * m.beat, m.beat * 0.5, 0.012 * soft, 0.008, 6000, 0);
    }
    if (m.drum) for (let s = 0; s < 8; s++) {
      const t = at + (s * bar) / 8;
      if (s % 4 === 0) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24); o.connect(g).connect(out); o.start(t); o.stop(t + 0.25); }
      const h = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); h.buffer = tail; f.type = "highpass"; f.frequency.value = 7000; g.gain.setValueAtTime(s % 2 ? 0.035 : 0.016, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); h.connect(f).connect(g).connect(out); h.start(t, 0, 0.08);
    }
  }
  const all = await c.startRendering(), kept = new AudioBuffer({ numberOfChannels: 2, length: Math.round(loop * RATE), sampleRate: RATE });
  for (let ch = 0; ch < 2; ch++) kept.copyToChannel(all.getChannelData(ch).subarray(Math.round(loop * RATE), Math.round(loop * RATE) + kept.length), ch);
  return kept;
};

const level = (b: AudioBuffer) => { const d = b.getChannelData(0); let e = 0, n = 0; for (let i = 0; i < d.length; i += 7) { e += d[i] * d[i]; n++; } return Math.sqrt(e / Math.max(1, n)) || 1; };

export interface Voiced { pcm: Int16Array; at: number }
/** Voice and music together. The music steps back while someone speaks. */
export const mixSound = async (total: number, voices: Voiced[], music: Music, own?: AudioBuffer): Promise<AudioBuffer> => {
  const c = new OfflineAudioContext(2, Math.ceil(total * RATE), RATE);
  const spoken = voices.map((v) => { const b = c.createBuffer(1, Math.max(1, v.pcm.length), 24_000), d = b.getChannelData(0); for (let i = 0; i < v.pcm.length; i++) d[i] = v.pcm[i] / 32768; return { b, at: v.at }; });
  const limit = c.createDynamicsCompressor(); limit.threshold.value = -4; limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.12; limit.connect(c.destination);
  // All voices get the same loudness, whichever model spoke them.
  for (const s of spoken) {
    const n = c.createBufferSource(), g = c.createGain();
    n.buffer = s.b; g.gain.value = Math.min(6, 0.125 / level(s.b)); n.connect(g).connect(limit); n.start(s.at);
  }
  const tune = music === "own" ? own : music === "none" ? undefined : await composeLoop(music);
  if (tune) {
    const n = c.createBufferSource(), g = c.createGain(), unit = 1 / level(tune), loud = 0.052 * unit, low = 0.0165 * unit;
    n.buffer = tune; n.loop = true;
    const rest = voices.length ? loud : 0.075 * unit;
    g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(rest, 0.8);
    let end = 0;
    spoken.forEach((s) => {
      // Short gaps between slides stay quiet. Otherwise the music would pump.
      if (s.at - end > 1.6 || !end) { g.gain.setValueAtTime(rest, Math.max(0.81, s.at - 0.5)); g.gain.linearRampToValueAtTime(low, Math.max(0.9, s.at + 0.1)); }
      end = s.at + s.b.duration;
      const next = spoken.find((x) => x.at > s.at);
      if (!next || next.at - end > 1.6) { g.gain.setValueAtTime(low, end + 0.1); g.gain.linearRampToValueAtTime(rest, end + 0.9); }
    });
    // A gain of its own, so the end can fade whatever the music does at that moment.
    const fade = c.createGain(); fade.gain.setValueAtTime(1, Math.max(0, total - 1.6)); fade.gain.linearRampToValueAtTime(0, total);
    n.connect(g).connect(fade).connect(limit); n.start(0);
  }
  return c.startRendering();
};
export const readMusic = async (file: File): Promise<AudioBuffer> => {
  if (file.size > 30 * 1024 * 1024) throw new Error("This music file is larger than 30 MB.");
  try { return await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await file.arrayBuffer()); } catch { throw new Error("This music file cannot be read. Please choose an MP3, M4A or WAV file."); }
};
