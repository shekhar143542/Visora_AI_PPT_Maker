"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Captions, ChevronDown, CircleAlert, Clapperboard, Crown, Download, FileUp, Loader2, Mic, Music as MusicIcon, PenLine, Play, Sparkles, Square, Wand2 } from "lucide-react";
import { SlideView } from "@/components/deck/SlideView";
import { usePlan } from "@/components/plan/PlanProvider";
import { Button } from "@/components/ui/button";
import { plan as timing } from "@/lib/video/render";
import { LANGUAGES, LENGTHS, MAX_SAY, MAX_SCRIPT, MUSIC, TRANSITIONS, VIDEO_LOCKED, VOICES, type Change, type Length, type Music } from "@/lib/video/types";
import { cn, timeAgo } from "@/lib/utils";
import { useVideo } from "./useVideo";

interface Mine { id: string; title: string; updatedAt: string }
const GIVES = [[PenLine, "A script written from your slides"], [Mic, "A natural voice, in many languages"], [Captions, "Subtitles in step with the voice"], [Sparkles, "Text that appears as it is spoken"], [MusicIcon, "Music that steps back for the voice"], [Download, "A Full HD MP4 to share anywhere"]] as const;
const clock = (s: number) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
const fileName = (t: string) => t.replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 100) || "presentation";

const Problem: React.FC<{ children: React.ReactNode }> = ({ children }) => <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /><div className="min-w-0 flex-1">{children}</div></div>;
const Choice = <T extends string>({ label, value, of, onPick }: { label: string; value: T; of: Record<T, string>; onPick: (v: T) => void }) => (
  <fieldset><legend className="text-sm font-semibold">{label}</legend><div className="mt-2 flex flex-wrap gap-1.5">{(Object.entries(of) as [T, string][]).map(([k, name]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onPick(k)} className={cn("h-9 rounded-lg border px-3 text-sm outline-none transition hover:bg-accent focus-visible:ring-2 focus-visible:ring-blue-500", value === k && "border-blue-600 bg-blue-600 text-white hover:bg-blue-600")}>{name}</button>)}</div></fieldset>
);
const Toggle: React.FC<{ id: string; title: string; text: string; on: boolean; set: (v: boolean) => void }> = ({ id, title, text, on, set }) => <div className="flex items-start justify-between gap-4"><label htmlFor={id} className="cursor-pointer"><span className="block text-sm font-semibold">{title}</span><span className="block text-xs text-muted-foreground">{text}</span></label><button id={id} type="button" role="switch" aria-checked={on} onClick={() => set(!on)} className={cn("relative h-6 w-10 shrink-0 rounded-full outline-none transition focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background", on ? "bg-blue-600" : "bg-muted-foreground/40")}><span className={cn("absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform", on && "translate-x-4")} /></button></div>;

const ScriptSettings: React.FC<{ language: string; setLanguage: (v: string) => void; length: Length; setLength: (v: Length) => void }> = ({ language, setLanguage, length, setLength }) => (
  <><label className="block text-sm font-semibold">Language of the voice
    <span className="relative mt-2 block"><select value={language} onChange={(e) => setLanguage(e.target.value)} className="h-10 w-full appearance-none rounded-lg border bg-background px-3 pr-9 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-blue-500">{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select><ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-muted-foreground" /></span></label>
    <Choice label="How much to say" value={length} of={LENGTHS} onPick={setLength} /></>
);

export const VideoMaker: React.FC<{ mine: Mine[] }> = ({ mine }) => {
  const c = useVideo();
  const plan = usePlan();
  const input = useRef<HTMLInputElement>(null), tune = useRef<HTMLInputElement>(null);
  const sample = useRef<HTMLAudioElement | null>(null);
  const [over, setOver] = useState(false);
  const [all, setAll] = useState(false);
  const [language, setLanguage] = useState<string>(LANGUAGES[0]);
  const [length, setLength] = useState<Length>("normal");
  const [again, setAgain] = useState(false);
  const [playing, setPlaying] = useState("");
  const guard = (go: () => void) => (plan.can("video") ? go() : plan.upgrade(VIDEO_LOCKED));
  const { stage, deck, script, options, setOptions } = c;
  const seconds = useMemo(() => { if (!deck || stage !== "edit") return 0; const shots = timing({ say: script, read: deck.info.map((s) => s.text), clips: script.map(() => null) }); const l = shots[shots.length - 1]; return l.at + l.length; }, [deck, script, stage]);

  useEffect(() => { window.scrollTo(0, 0); sample.current?.pause(); setPlaying(""); }, [stage]);
  useEffect(() => () => sample.current?.pause(), []);
  useEffect(() => {
    if (stage !== "making" && stage !== "writing" && stage !== "done") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [stage]);

  const hear = (id: string) => {
    sample.current?.pause();
    if (playing === id) { setPlaying(""); return; }
    const a = new Audio(`/voice/${id}.m4a`);
    sample.current = a; a.onended = () => setPlaying("");
    setPlaying(id); a.play().catch(() => setPlaying(""));
  };
  const pickMusic = async (f: File) => {
    try { c.setError(""); const { readMusic } = await import("@/lib/video/music"); c.setOwnMusic({ name: f.name, sound: await readMusic(f) }); setOptions({ ...options, music: "own" }); } catch (e) { c.setError(e instanceof Error ? e.message : "This music file cannot be read."); }
  };

  if (stage === "opening" || stage === "writing" || stage === "making") return (
    <div className="mx-auto flex min-h-[65vh] max-w-3xl flex-col items-center justify-center gap-6 text-center">
      {stage === "making" ? <canvas ref={c.show} width={960} height={540} className="aspect-video w-full rounded-2xl bg-[#0b0d12] shadow-xl ring-1 ring-black/10 dark:ring-white/10" aria-hidden /> : <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400"><Clapperboard className="h-7 w-7" /></span>}
      <div><h1 className="text-2xl font-semibold tracking-tight">{stage === "opening" ? "Opening your presentation" : stage === "writing" ? "Writing your script" : "Making your video"}</h1>{stage === "making" && <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">The video is made on your own computer. Please keep this page open.</p>}</div>
      {c.progress ? <div className="w-full max-w-md" role="status"><div className="flex justify-between text-sm"><span className="font-medium">{c.progress.label}</span><span className="tabular-nums text-muted-foreground">{Math.round(c.progress.part * 100)}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-blue-600 transition-[width] duration-300" style={{ width: `${Math.max(3, c.progress.part * 100)}%` }} /></div></div> : <Loader2 className="h-5 w-5 animate-spin" />}
      {stage !== "opening" && <Button variant="outline" className="rounded-xl" onClick={c.cancel}>Cancel</Button>}
    </div>
  );

  if (stage === "setup" && deck) return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Button variant="ghost" className="-ml-3 gap-2" onClick={c.leave}><ArrowLeft className="h-4 w-4" />Other presentation</Button>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        <div><div className="overflow-hidden rounded-2xl border shadow-lg"><SlideView slide={deck.subject.slides[0]} theme={deck.subject.theme} /></div><h1 className="mt-5 text-2xl font-semibold tracking-tight">{deck.subject.title}</h1><p className="mt-1 text-sm text-muted-foreground">{deck.info.length} {deck.info.length === 1 ? "slide" : "slides"}</p></div>
        <div className="space-y-6 rounded-2xl border bg-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight">First, the script</h2>
          <ScriptSettings {...{ language, setLanguage, length, setLength }} />
          {c.error && <Problem>{c.error}</Problem>}
          <Button onClick={() => c.write(language, length)} className="h-12 w-full gap-2 rounded-xl bg-blue-600 text-[15px] text-white hover:bg-blue-700"><Wand2 className="h-4 w-4" />Write my script</Button>
          <Button variant="ghost" className="-mt-3 w-full rounded-xl" onClick={() => { c.setError(""); c.setStage("edit"); }}>I’ll write it myself</Button>
          <p className="text-xs leading-relaxed text-muted-foreground">You can change every word before the video is made. Your slides and script are sent to an outside AI service, which may use them to improve its products. The finished video stays on your computer.</p>
        </div>
      </div>
    </div>
  );

  if (stage === "edit" && deck) {
    const english = c.language === "en", words = script.some((t) => t.trim());
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0"><Button variant="ghost" className="-ml-3 gap-2" onClick={c.leave}><ArrowLeft className="h-4 w-4" />Other presentation</Button><h1 className="mt-1 truncate text-2xl font-semibold tracking-tight">{deck.subject.title}</h1><p className="mt-1 text-sm text-muted-foreground">About {clock(seconds)} long. Change the words until they sound like you.</p></div>
          <Button variant="outline" className="gap-2 rounded-xl" aria-expanded={again} onClick={() => setAgain(!again)}><Wand2 className="h-4 w-4" />{words ? "Write it again" : "Write it for me"}</Button>
        </div>
        {again && <div className="grid items-end gap-5 rounded-2xl border bg-card p-5 sm:grid-cols-[minmax(0,1fr)_auto_auto]"><ScriptSettings {...{ language, setLanguage, length, setLength }} /><Button className="h-10 rounded-xl bg-blue-600 text-white hover:bg-blue-700" onClick={() => { if (!words || window.confirm("Replace the script with a new one?")) { setAgain(false); c.write(language, length); } }}>Write script</Button></div>}
        {c.error && <Problem><p>{c.error}</p>{c.limited && <><p className="mt-1">You can wait for the voices to come back tomorrow, or make the video now:</p><div className="mt-3 flex flex-wrap gap-2">{english && <Button size="sm" className="rounded-lg bg-blue-600 text-white hover:bg-blue-700" onClick={() => c.make("here")}>Use the backup voice</Button>}<Button size="sm" variant="outline" className="rounded-lg text-foreground" onClick={() => c.make("silent")}>Subtitles and music only</Button></div>{english && <p className="mt-2 text-xs opacity-80">The backup voice runs on your computer. It needs a minute or two for each minute of video, and downloads about 90 MB the first time.</p>}</>}</Problem>}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <ol className="space-y-4">{deck.subject.slides.map((s, i) => (
            <li key={s.id} className="grid gap-4 rounded-2xl border bg-card p-4 sm:grid-cols-[220px_minmax(0,1fr)]">
              <div><div className="overflow-hidden rounded-lg border"><SlideView slide={s} theme={deck.subject.theme} /></div><p className="mt-2 truncate text-xs text-muted-foreground">Slide {i + 1}</p></div>
              <div className="flex flex-col"><textarea aria-label={`What the voice says on slide ${i + 1}`} dir="auto" value={script[i]} maxLength={MAX_SAY} placeholder="What should the voice say here? Leave it empty to show the slide in silence." onChange={(e) => c.setScript(script.map((t, j) => (j === i ? e.target.value : t)))} className="min-h-32 w-full flex-1 resize-y rounded-xl border bg-background px-3.5 py-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-blue-500 leading-relaxed [field-sizing:content]" /></div>
            </li>))}</ol>
          <aside className="space-y-6 rounded-2xl border bg-card p-5 lg:sticky lg:top-20">
            <fieldset><legend className="text-sm font-semibold">Voice</legend><div className="mt-2 grid gap-1.5">
              {VOICES.map((v) => <div key={v.id} className={cn("flex items-center rounded-xl border transition", options.voice === v.id && "border-blue-600 bg-blue-600/10")}><button type="button" aria-pressed={options.voice === v.id} onClick={() => setOptions({ ...options, voice: v.id })} className="flex-1 rounded-l-xl px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-blue-500"><span className="block text-sm font-medium">{v.name}</span><span className="block text-xs text-muted-foreground">{v.who}</span></button>
                <button type="button" onClick={() => hear(v.id)} aria-label={playing === v.id ? "Stop" : `Hear the ${v.name.toLowerCase()} voice`} className="mr-2 flex h-8 w-8 items-center justify-center rounded-full bg-muted outline-none transition hover:bg-accent focus-visible:ring-2 focus-visible:ring-blue-500">{playing === v.id ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}</button></div>)}
              <button type="button" aria-pressed={options.voice === "none"} onClick={() => setOptions({ ...options, voice: "none" })} className={cn("rounded-xl border px-3 py-2 text-left text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-blue-500", options.voice === "none" && "border-blue-600 bg-blue-600/10")}>No voice</button></div></fieldset>
            <div><Choice label="Music" value={options.music} of={MUSIC} onPick={(m: Music) => (m === "own" ? tune.current?.click() : setOptions({ ...options, music: m }))} />{options.music === "own" && c.ownMusic && <p className="mt-2 truncate text-xs text-muted-foreground">{c.ownMusic.name}</p>}<input ref={tune} type="file" hidden accept="audio/*" aria-label="Music file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) pickMusic(f); }} /></div>
            <Choice label="Between slides" value={options.change} of={TRANSITIONS} onPick={(v: Change) => setOptions({ ...options, change: v })} />
            <Toggle id="video-subtitles" title="Subtitles" text="Below the slide, so nothing is covered" on={options.subtitles} set={(subtitles) => setOptions({ ...options, subtitles })} />
            {deck.subject.kind === "pdf" ? <p className="text-xs text-muted-foreground">PDF pages are pictures, so each one appears as a whole. Use the PowerPoint file to have words appear as they are spoken.</p> : <Toggle id="video-animate" title="Animated text" text="Words appear as they are spoken" on={options.animate} set={(animate) => setOptions({ ...options, animate })} />}
            {c.tooLong && <Problem>The script has {c.letters.toLocaleString("en")} characters. Please shorten it to {MAX_SCRIPT.toLocaleString("en")}, about ten minutes.</Problem>}
            <Button disabled={c.tooLong} onClick={() => c.make()} className="h-12 w-full gap-2 rounded-xl bg-blue-600 text-[15px] text-white hover:bg-blue-700"><Clapperboard className="h-4 w-4" />Make my video</Button>
          </aside>
        </div>
      </div>
    );
  }

  if (stage === "done" && deck && c.film) {
    const f = c.film, name = fileName(deck.subject.title);
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <Button variant="ghost" className="-ml-3 gap-2" onClick={() => { c.setError(""); c.setStage("edit"); }}><ArrowLeft className="h-4 w-4" />Change something</Button>
        <video src={f.url} poster={f.poster} controls playsInline className="aspect-video max-h-[68vh] w-full rounded-2xl bg-[#0b0d12] shadow-xl" aria-label={`Video of ${deck.subject.title}`} />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><h1 className="text-2xl font-semibold tracking-tight">Your video is ready</h1><p className="mt-1 text-sm text-muted-foreground">{clock(f.seconds)}, Full HD, {(f.blob.size / 1_048_576).toFixed(1)} MB</p></div>
          <div className="flex flex-wrap gap-2.5">{options.subtitles && f.srt && <Button variant="outline" className="h-11 gap-2 rounded-xl" asChild><a href={`data:application/x-subrip;charset=utf-8,${encodeURIComponent(f.srt)}`} download={`${name}.srt`}><Captions className="h-4 w-4" />Subtitle file</a></Button>}<Button className="h-11 gap-2 rounded-xl bg-blue-600 px-6 text-white hover:bg-blue-700" asChild><a href={f.url} download={`${name}.mp4`}><Download className="h-4 w-4" />Download video</a></Button></div>
        </div>
        <p className="text-sm text-muted-foreground">Visora does not store your video, so download it before you leave this page. Your script stays in this browser.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="grid overflow-hidden rounded-3xl bg-[#0b1024] text-white shadow-xl shadow-blue-950/20 ring-1 ring-white/10 lg:grid-cols-[1.05fr_1fr]">
        <div className="px-6 py-9 sm:px-10 sm:py-12">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-medium text-amber-200"><Crown className="h-3.5 w-3.5" />Premium</p>
          <h1 className="mt-4 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">AI Video Maker</h1>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/75">Turn your slides into a narrated video. No camera, no microphone and no editing.</p>
          <ul className="mt-7 grid gap-x-6 gap-y-3 sm:grid-cols-2">{GIVES.map(([Icon, t]) => <li key={t} className="flex items-start gap-2.5 text-sm text-white/85"><Icon className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />{t}</li>)}</ul>
        </div>
        <div className="p-5 sm:p-7 lg:pl-0">
          <button type="button" onClick={() => guard(() => input.current?.click())} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) guard(() => c.openFile(f)); }}
            className={cn("flex h-full min-h-64 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center outline-none transition focus-visible:ring-2 focus-visible:ring-blue-400", over ? "border-blue-400 bg-blue-500/20" : "border-white/25 bg-white/5 hover:border-white/50 hover:bg-white/10")}>
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#0b1024]"><FileUp className="h-6 w-6" /></span><span className="mt-5 text-lg font-semibold">{over ? "Drop it here" : "Choose a file for your video"}</span><span className="mt-1 text-sm text-white/65">PowerPoint (.pptx) or PDF, up to 30 slides</span>
          </button>
          <input ref={input} type="file" hidden accept=".pptx,.pdf,.ppt" aria-label="Presentation file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) c.openFile(f); }} />
        </div>
      </section>
      {c.error && <Problem>{c.error}</Problem>}
      {mine.length > 0 && <section aria-labelledby="own-title"><h2 id="own-title" className="mb-3 text-lg font-semibold tracking-tight">Or use one you made in Visora</h2>
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">{(all ? mine : mine.slice(0, 6)).map((p) => <li key={p.id}><button type="button" onClick={() => guard(() => c.openOwn(p.id))} className="group flex w-full items-center gap-4 px-5 py-3.5 text-left outline-none transition hover:bg-accent focus-visible:bg-accent"><span className="min-w-0 flex-1 truncate text-sm font-medium">{p.title}</span><span className="shrink-0 text-xs text-muted-foreground" suppressHydrationWarning>{timeAgo(p.updatedAt)}</span><span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400">Make video<ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></span></button></li>)}</ul>
        {mine.length > 6 && !all && <Button variant="ghost" className="mt-2 gap-1.5" onClick={() => setAll(true)}>Show all {mine.length}<ChevronDown className="h-4 w-4" /></Button>}</section>}
    </div>
  );
};
