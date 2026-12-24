// The backup voice. It runs on the visitor's own computer, so it has no daily limit. English only.
import { KokoroTTS } from "./kokoro.web.js";

let ready;
const open = () => (ready ??= KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
  dtype: "q8", device: "wasm",
  progress_callback: (p) => { if (p.status === "progress" && /\.onnx/.test(p.file ?? "")) postMessage({ loading: p.progress / 100 }); },
}));

onmessage = async ({ data: { id, text, voice } }) => {
  try {
    const tts = await open();
    const sound = await tts.generate(text, { voice });
    postMessage({ id, pcm: sound.audio, rate: sound.sampling_rate }, [sound.audio.buffer]);
  } catch (e) { ready = undefined; postMessage({ id, error: String(e?.message ?? e) }); }
};
