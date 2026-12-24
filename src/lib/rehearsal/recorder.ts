import { RATE, type Mark, type Recording } from "./types";

/** Runs beside the page, so a busy page never loses sound. */
const WORKLET = `registerProcessor("tap", class extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(2048); this.n = 0; }
  process(inputs) {
    const ch = inputs[0]; if (!ch || !ch.length) return true;
    for (let i = 0; i < ch[0].length; i++) {
      let v = 0; for (let c = 0; c < ch.length; c++) v += ch[c][i];
      this.buf[this.n++] = v / ch.length;
      if (this.n === 2048) { this.port.postMessage(this.buf.slice(0)); this.n = 0; }
    }
    return true;
  }
});`;

const REASONS: Record<string, string> = {
  NotAllowedError: "Your browser is blocking the microphone. Click the icon next to the address bar, allow the microphone, then try again.",
  NotFoundError: "No microphone was found. Connect one, then try again.",
  NotReadableError: "Another app is using your microphone. Close it, then try again.",
};

/** Records the voice and remembers when each slide was shown. The number of samples is the clock, so times are exact. */
export class Recorder {
  private chunks: Int16Array[] = [];
  private samples = 0;
  private marks: Mark[] = [];
  private stream?: MediaStream;
  private ctx?: AudioContext;
  private carry = new Float32Array(0);
  private on = false;
  /** 0 to 1, for the meter. */
  level = 0;
  onLost?: () => void;

  get seconds() { return this.samples / RATE; }
  get recording() { return this.on; }

  async open() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser cannot record sound here. Open Visora over https in a current browser.");
    try {
      // Echo cancelling can swallow words; there is no other sound in a rehearsal.
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
      this.ctx = new AudioContext();
      const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
      await this.ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
      const tap = new AudioWorkletNode(this.ctx, "tap");
      tap.port.onmessage = (e) => this.take(e.data as Float32Array);
      this.ctx.createMediaStreamSource(this.stream).connect(tap);
      // Some browsers only run what is connected to an output. The tap itself stays silent.
      tap.connect(this.ctx.destination);
      await this.ctx.resume();
      this.stream.getAudioTracks()[0]?.addEventListener("ended", () => this.onLost?.());
    } catch (e) {
      this.close();
      throw new Error(REASONS[(e as { name?: string })?.name ?? ""] ?? "The microphone could not be started. Please try again.");
    }
  }

  private take(input: Float32Array) {
    let peak = 0;
    for (let i = 0; i < input.length; i += 4) peak = Math.max(peak, Math.abs(input[i]));
    this.level = Math.max(peak, this.level * 0.85);
    if (!this.on) return;
    // Average neighbouring samples down to 16 kHz.
    const step = this.ctx!.sampleRate / RATE, all = new Float32Array(this.carry.length + input.length);
    all.set(this.carry); all.set(input, this.carry.length);
    const n = Math.floor(all.length / step), out = new Int16Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step));
      let sum = 0;
      for (let k = a; k < b; k++) sum += all[k];
      out[i] = Math.max(-1, Math.min(1, sum / (b - a))) * 32767;
    }
    this.carry = all.slice(Math.floor(n * step));
    this.chunks.push(out);
    this.samples += n;
  }

  start(slide: number) { this.chunks = []; this.samples = 0; this.carry = new Float32Array(0); this.marks = [{ slide, at: 0 }]; this.on = true; }
  show(slide: number) { this.marks.push({ slide, at: this.samples }); }
  pause() { this.on = false; }
  resume() { this.on = true; }

  finish(): Recording {
    this.on = false;
    const pcm = new Int16Array(this.samples);
    let at = 0;
    this.chunks.forEach((c) => { pcm.set(c, at); at += c.length; });
    this.chunks = [];
    return { pcm, marks: this.marks };
  }
  close() {
    this.on = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close().catch(() => {});
    this.stream = this.ctx = undefined;
  }
}
