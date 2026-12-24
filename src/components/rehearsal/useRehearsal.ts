"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { deckForCritic } from "@/actions/critic";
import { readDeckFile } from "@/lib/critic/open";
import { closestThemes, dataOf, ownNotes, sourceOf, type Subject } from "@/lib/critic/repair";
import { MAX_SLIDES } from "@/lib/critic/types";
import { toDeck } from "@/lib/deck/legacy";
import { featuredThemes, themeByName } from "@/lib/deck/themes";
import { buildReport, buildSlides, measure, piecesOf, toWav, voicedFrames } from "@/lib/rehearsal/measure";
import { Recorder } from "@/lib/rehearsal/recorder";
import { RATE, type Coach, type Recording, type Report, type SlideInfo, type Sound } from "@/lib/rehearsal/types";

export type Stage = "start" | "opening" | "ready" | "live" | "working" | "report";
export interface Take { subject: Subject; info: SlideInfo[] }
export interface Past { at: string; score: number; seconds: number; fillers: number }

const pastKey = (title: string) => `visora-rehearsals:${title}`;
const readPast = (title: string): Past[] => { try { const v = JSON.parse(localStorage.getItem(pastKey(title)) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };

const send = async <T,>(url: string, init: RequestInit, signal: AbortSignal): Promise<T> => {
  for (let attempt = 0; ; attempt++) {
    let message = "The connection was lost. Your recording is still here: please try again.", again = true;
    try {
      const res = await fetch(url, { method: "POST", ...init, signal });
      const data = await res.json().catch(() => null);
      if (res.ok && data) return data as T;
      message = data?.message ?? "Something went wrong. Your recording is still here: please try again.";
      again = res.status === 429 || res.status >= 502;
    } catch (e) { if (signal.aborted) throw e; }
    if (!again || attempt >= 2) throw new Error(message);
    // The AI allows only some requests a minute, so waiting often helps.
    await new Promise((r) => setTimeout(r, [4000, 15000][attempt] + Math.random() * 1500));
    signal.throwIfAborted();
  }
};

export const useRehearsal = () => {
  const [stage, setStage] = useState<Stage>("start");
  const [take, setTake] = useState<Take | null>(null);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<{ label: string; done: number; total: number } | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [past, setPast] = useState<Past[]>([]);
  /** In minutes. 0 means no goal. */
  const [target, setTarget] = useState(0);
  const recorder = useRef<Recorder | null>(null);
  const stop = useRef(new AbortController());
  /** Kept until a new rehearsal starts, so a busy AI never costs the speaker their work. */
  const kept = useRef<{ rec: Recording; sound: Sound; heard: Map<string, { text: string; language: string }> } | null>(null);
  const closeMic = () => { recorder.current?.close(); recorder.current = null; };
  useEffect(() => () => { stop.current.abort(); closeMic(); }, []);

  const open = async (job: () => Promise<Subject>) => {
    setError(""); setStage("opening");
    try {
      const subject = await job();
      const slides = subject.slides.filter((s) => !s.hidden);
      if (!slides.length) throw new Error("This presentation has no slides yet.");
      const shown = { ...subject, slides };
      setTake({ subject: shown, info: slides.map((s, i) => {
        const texts = sourceOf(s, shown).texts.map((t) => t.text);
        return { n: i + 1, title: s.slideName || `Slide ${i + 1}`, text: [...texts, dataOf(s)].filter(Boolean).join("\n").slice(0, 2500), notes: ownNotes(s.notes) };
      }) });
      setPast(readPast(subject.title));
      setStage("ready");
    } catch (e) { setError(e instanceof Error ? e.message : "This presentation could not be opened."); setStage("start"); } finally { setProgress(null); }
  };
  const openFile = (file: File) => open(async () => {
    const { deck, ext } = await readDeckFile(file, (done, total) => setProgress({ label: "Reading your file", done, total }));
    return { title: deck.title, slides: deck.slides, sources: deck.sources, look: deck.look, kind: ext, theme: closestThemes(deck.look, featuredThemes)[0] };
  });
  const openOwn = (id: string) => open(async () => {
    const p = await deckForCritic(id);
    if (p.error) throw new Error(p.error);
    const slides = toDeck(p.slides);
    if (slides.length > MAX_SLIDES) throw new Error(`This presentation has ${slides.length} slides. You can rehearse up to ${MAX_SLIDES}.`);
    return { title: p.title!, slides, kind: "own", theme: themeByName(p.themeName) };
  });

  const openMic = useCallback(async () => {
    setError("");
    if (recorder.current) return recorder.current;
    const r = new Recorder();
    await r.open();
    recorder.current = r;
    return r;
  }, []);

  const analyse = async () => {
    const k = kept.current;
    if (!take || !k) return;
    stop.current.abort();
    const { signal } = (stop.current = new AbortController());
    setError(""); setStage("working");
    try {
      const { rec, sound, heard } = k;
      const jobs = sound.slides.filter((s) => s.voiced >= 0.6).flatMap((s) => piecesOf(rec.pcm, s.parts).map((pcm, i) => ({ id: `${s.slide}.${i}`, slide: s.slide, pcm })));
      const total = jobs.length + 1;
      const show = () => setProgress({ label: heard.size < jobs.length ? "Listening to what you said" : "Writing your report", done: heard.size, total });
      show();
      const queue = jobs.filter((j) => !heard.has(j.id));
      await Promise.all(Array.from({ length: 3 }, async () => {
        for (let j = queue.shift(); j; j = queue.shift()) {
          const voiced = voicedFrames(j.pcm).reduce((a, b) => a + b, 0) / 50;
          heard.set(j.id, voiced < 0.4 ? { text: "", language: "" } : await send(`/api/rehearsal/listen?voiced=${voiced.toFixed(1)}`, { body: toWav(j.pcm), headers: { "Content-Type": "audio/wav" } }, signal));
          show();
        }
      }));
      const said: Record<number, string> = {}, spoken = new Map<string, number>();
      jobs.forEach((j) => { const h = heard.get(j.id)!; said[j.slide] = [said[j.slide], h.text].filter(Boolean).join(" "); if (h.text) spoken.set(h.language, (spoken.get(h.language) ?? 0) + h.text.length); });
      const language = [...spoken].sort((a, b) => b[1] - a[1])[0]?.[0] || "en";
      const slides = buildSlides(sound, take.info, said, language);
      if (!slides.some((s) => s.words)) throw new Error("No words could be heard in this recording. Check your microphone and try again.");
      const coach = await send<Coach>("/api/rehearsal/coach", { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: take.subject.title, total: take.info.length, slides: slides.map((s) => ({ n: s.n, title: s.title, text: s.text, said: s.transcript })) }) }, signal);
      const r = buildReport(sound, slides, coach, language, take.info.length, target ? target * 60 : undefined);
      const before = readPast(take.subject.title);
      setPast(before);
      try { localStorage.setItem(pastKey(take.subject.title), JSON.stringify([...before, { at: new Date().toISOString(), score: r.score, seconds: r.seconds, fillers: r.fillerCount }].slice(-12))); } catch { /* Private windows may not keep anything. */ }
      setReport(r); setStage("report");
    } catch (e) {
      if (signal.aborted) return;
      setError(e instanceof Error ? e.message : "Something went wrong. Your recording is still here: please try again.");
    } finally { if (!signal.aborted) setProgress(null); }
  };

  const finish = () => {
    const rec = recorder.current?.finish();
    closeMic();
    if (!rec) return;
    const sound = measure(rec);
    if (sound.voiced < 3) { setError(rec.pcm.length < RATE * 5 ? "This rehearsal was too short to judge. Speak for at least a few sentences." : "Your microphone recorded almost nothing. Check that the right microphone is chosen and not muted, then try again."); setStage("ready"); return; }
    kept.current = { rec, sound, heard: new Map() };
    analyse();
  };
  const cancel = () => { recorder.current?.finish(); closeMic(); setStage("ready"); };
  const again = () => { stop.current.abort(); kept.current = null; setReport(null); setError(""); setProgress(null); if (take) setPast(readPast(take.subject.title)); setStage("ready"); };
  const leave = () => { again(); closeMic(); setTake(null); setTarget(0); setStage("start"); };

  /** The speaker's own voice on one slide, only in this browser. */
  const soundOf = (n: number): string | null => {
    const k = kept.current, s = k?.sound.slides.find((x) => x.slide === n - 1);
    if (!k || !s) return null;
    const all = s.parts.map(([a, b]) => k.rec.pcm.subarray(a, b)), pcm = new Int16Array(all.reduce((x, a) => x + a.length, 0));
    let at = 0;
    all.forEach((a) => { pcm.set(a, at); at += a.length; });
    return URL.createObjectURL(toWav(pcm));
  };
  return { stage, setStage, take, error, setError, progress, report, past, target, setTarget, openFile, openOwn, openMic, closeMic, recorder, finish, cancel, analyse, again, leave, soundOf };
};
