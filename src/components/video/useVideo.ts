"use client";

import { useEffect, useRef, useState } from "react";
import { beginVideo } from "@/actions/tries";
import type { Subject } from "@/lib/critic/repair";
import { fileSubject, ownSubject, slideInfo } from "@/lib/critic/subject";
import type { SlideInfo } from "@/lib/rehearsal/types";
import type { Film } from "@/lib/video/render";
import { MAX_SCRIPT, MAX_SLIDES, type Clip, type Length, type Options } from "@/lib/video/types";

export type Stage = "start" | "opening" | "setup" | "writing" | "edit" | "making" | "done";
export interface Deck { subject: Subject; info: SlideInfo[] }
export type How = "best" | "here" | "silent";
const FIRST: Options = { voice: "Sulafat", music: "calm", subtitles: true, animate: true, change: "fade" };
const say = (e: unknown, or: string) => (e instanceof Error && e.message ? e.message : or);

/** A script is work, so it is kept in this browser until it is written anew. */
const draftKey = (d: Deck) => `visora-video:${d.subject.title}:${d.info.length}`;
interface Draft { slides: string; language: string; script: string[] }
const mark = (d: Deck) => { let h = 7; for (const c of d.info.map((s) => s.text).join("|")) h = (h * 31 + c.charCodeAt(0)) | 0; return String(h); };
const readDraft = (d: Deck): Draft | null => { try { const v = JSON.parse(localStorage.getItem(draftKey(d)) ?? "null") as Draft | null; return v && v.slides === mark(d) && v.script.length === d.info.length ? v : null; } catch { return null; } };

export const useVideo = () => {
  const [stage, setStage] = useState<Stage>("start");
  const [deck, setDeck] = useState<Deck | null>(null);
  const [error, setError] = useState("");
  const [limited, setLimited] = useState(false);
  const [progress, setProgress] = useState<{ label: string; part: number } | null>(null);
  const [script, setScript] = useState<string[]>([]);
  const [language, setLanguage] = useState("en");
  const [options, setOptions] = useState(FIRST);
  const [ownMusic, setOwnMusic] = useState<{ name: string; sound: AudioBuffer } | null>(null);
  const [film, setFilm] = useState<Film | null>(null);
  const show = useRef<HTMLCanvasElement>(null);
  const stop = useRef(new AbortController());
  const made = useRef<Film | null>(null);
  /** The same while somebody works on one presentation, so changes do not use up a second free try. */
  const run = useRef("");
  const forget = () => { if (made.current) URL.revokeObjectURL(made.current.url); made.current = null; setFilm(null); };
  const fresh = () => { stop.current.abort(); stop.current = new AbortController(); return stop.current.signal; };
  useEffect(() => () => { stop.current.abort(); if (made.current) URL.revokeObjectURL(made.current.url); }, []);
  useEffect(() => {
    if (!deck || !script.some(Boolean) || (stage !== "edit" && stage !== "making" && stage !== "done")) return;
    try { localStorage.setItem(draftKey(deck), JSON.stringify({ slides: mark(deck), language, script })); } catch { /* a full browser store must not stop the work */ }
  }, [deck, script, language, stage]);

  const open = async (job: () => Promise<Subject>) => {
    setError(""); setStage("opening");
    try {
      const subject = await job(), slides = subject.slides.filter((s) => !s.hidden);
      if (!slides.length) throw new Error("This presentation has no slides yet.");
      if (slides.length > MAX_SLIDES) throw new Error(`This presentation has ${slides.length} slides. A video can have up to ${MAX_SLIDES}. Hide or remove some slides first.`);
      const shown = { ...subject, slides }, d = { subject: shown, info: slideInfo(shown) }, draft = readDraft(d);
      run.current = crypto.randomUUID();
      setDeck(d);
      if (draft) { setScript(draft.script); setLanguage(draft.language); setStage("edit"); } else { setScript(d.info.map(() => "")); setStage("setup"); }
    } catch (e) { setError(say(e, "This presentation could not be opened.")); setStage("start"); } finally { setProgress(null); }
  };
  const openFile = (file: File) => open(() => fileSubject(file, (done, total) => setProgress({ label: `Reading page ${done} of ${total}`, part: done / total })));
  const openOwn = (id: string) => open(() => ownSubject(id, "turn into a video"));

  const write = async (wanted: string, length: Length) => {
    if (!deck) return;
    const signal = fresh(), back = stage;
    setError(""); setStage("writing"); setProgress(null);
    try {
      const { toCanvases } = await import("@/lib/deck/export");
      let room = 3_600_000;
      const shots = (await toCanvases(deck.subject.slides, deck.subject.theme, 0.5, (d, n) => setProgress({ label: "Looking at your slides", part: (d / n) * 0.4 }))).map((c) => { const s = c.toDataURL("image/jpeg", 0.68).split(",")[1]; room -= s.length; return room > 0 && s.length < 400_000 ? s : undefined; });
      signal.throwIfAborted();
      setProgress({ label: "Writing what the voice will say", part: 0.55 });
      const res = await fetch("/api/video/script", { method: "POST", headers: { "Content-Type": "application/json", "x-run": run.current }, signal, body: JSON.stringify({ title: deck.subject.title, language: wanted, length, slides: deck.info.map((s, i) => ({ title: s.title, text: s.text, notes: s.notes, shot: shots[i] })) }) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !Array.isArray(data?.say)) throw new Error(data?.message ?? "The script could not be written. Please try again.");
      setScript(data.say); setLanguage(data.language); setStage("edit");
    } catch (e) { if (signal.aborted) return; setError(say(e, "The script could not be written.")); setStage(back === "edit" ? "edit" : "setup"); } finally { if (!signal.aborted) setProgress(null); }
  };

  const make = async (how: How = "best") => {
    if (!deck) return;
    const signal = fresh();
    setError(""); setLimited(false); forget(); setStage("making"); setProgress({ label: "Starting", part: 0 });
    const { narrate, narrateHere, VoiceLimit } = await import("@/lib/video/narrate");
    try {
      const { formats, makeFilm } = await import("@/lib/video/render");
      await formats();
      const { error: refused } = await beginVideo(run.current);
      if (refused) throw new Error(refused);
      signal.throwIfAborted();
      let clips: (Clip | null)[] = script.map(() => null);
      if (options.voice !== "none" && how !== "silent" && script.some((t) => t.trim())) {
        const step = (label: string, part: number) => setProgress({ label, part: part * 0.35 });
        step("Recording the voice", 0.05);
        try {
          clips = how === "here" ? await narrateHere(script, options.voice, step, signal) : await narrate(script, options.voice, (d, n) => step("Recording the voice", n ? 0.05 + 0.95 * (d / n) : 1), signal, run.current);
        } catch (e) { if (e instanceof VoiceLimit) setLimited(true); throw e; }
      }
      const result = await makeFilm({ slides: deck.subject.slides, theme: deck.subject.theme, say: script.map((t) => t.trim()), read: deck.info.map((s) => s.text), clips, options: { ...options, subtitles: options.subtitles && script.some((t) => t.trim()) }, ownMusic: ownMusic?.sound },
        show.current, (label, part) => setProgress({ label, part: 0.35 + part * 0.65 }), signal);
      if (signal.aborted) { URL.revokeObjectURL(result.url); return; }
      made.current = result; setFilm(result); setStage("done");
    } catch (e) { if (signal.aborted) return; if (!(e instanceof VoiceLimit)) console.error("Video could not be made", e); setError(say(e, "The video could not be made. Please try again.")); setStage("edit"); } finally { if (!signal.aborted) setProgress(null); }
  };

  const cancel = () => { stop.current.abort(); setProgress(null); setStage(script.some(Boolean) ? "edit" : "setup"); };
  const leave = () => { stop.current.abort(); forget(); setError(""); setLimited(false); setDeck(null); setProgress(null); setStage("start"); };
  const letters = script.reduce((n, t) => n + t.trim().length, 0);
  return { stage, setStage, deck, error, setError, limited, setLimited, progress, script, setScript, language, options, setOptions, ownMusic, setOwnMusic, film, show, openFile, openOwn, write, make, cancel, leave, tooLong: letters > MAX_SCRIPT, letters };
};
