"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import css from "./landing.module.css";
import films from "./spoken.json";

type Lang = keyof typeof films;
/** Every film was made by the Video Maker itself: the same four slides, each time with another voice. */
const LANGS: { id: Lang; name: string; say: string }[] = [
  { id: "en", name: "English", say: "English" }, { id: "hi", name: "हिन्दी", say: "Hindi" }, { id: "te", name: "తెలుగు", say: "Telugu" }, { id: "es", name: "Español", say: "Spanish" },
];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const Wave: React.FC<{ bars: number[] }> = ({ bars }) => <path d={bars.map((b, i) => { const h = Math.max(2.5, b * 0.47); return `M${i * 6 + 3} ${50 - h}V${50 + h}`; }).join("")} />;

export const VideoDemo: React.FC = () => {
  const [lang, setLang] = useState<Lang>("en");
  const [sound, setSound] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [near, setNear] = useState(false);
  const [now, setNow] = useState(-1);
  const film = films[lang];
  const video = useRef<HTMLVideoElement>(null), list = useRef<HTMLOListElement>(null);
  const done = useRef<SVGRectElement>(null), range = useRef<HTMLInputElement>(null), time = useRef<HTMLSpanElement>(null);
  /** Paused by the visitor, so scrolling must not start it again. */
  const held = useRef(false), visible = useRef(false);
  const clip = useId();

  useEffect(() => {
    const v = video.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) held.current = true;
    const seen = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; if (e.isIntersecting && !held.current) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.35 });
    const close = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); close.disconnect(); } }, { rootMargin: "700px" });
    seen.observe(v); close.observe(v);
    return () => { seen.disconnect(); close.disconnect(); };
  }, []);

  useEffect(() => {
    let id = 0;
    const tick = () => {
      const t = video.current?.currentTime ?? 0;
      done.current?.setAttribute("width", String((t / film.seconds) * film.wave.length * 6));
      if (range.current && document.activeElement !== range.current) range.current.value = String(t);
      if (time.current) time.current.textContent = `${clock(t)} / ${clock(film.seconds)}`;
      let at = -1;
      film.cues.forEach((c, i) => { if (t >= c.s - 0.05) at = i; });
      setNow(at);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [film]);

  // Only the list moves, never the page.
  useEffect(() => {
    const box = list.current, row = box?.children[Math.max(0, now)] as HTMLElement | undefined;
    if (box && row) box.scrollTo({ top: row.offsetTop - box.clientHeight / 2 + row.offsetHeight / 2, behavior: "smooth" });
  }, [now, lang]);

  const play = () => { held.current = false; video.current!.play().catch(() => {}); };
  const go = (t: number) => { video.current!.currentTime = t; play(); };
  const hear = (on: boolean) => { const v = video.current!; v.muted = !on; setSound(on); if (on) go(0); };

  return (
    <section id="video" className={css.spoken}>
      <div className={css.wrap}>
        <div className={css.spokenHead}>
          <h2>Can’t be there? <br />Your slides can speak for you.</h2>
          <p>The Video Maker turns a presentation into a finished video, with a voice, subtitles and music. Hear the same four slides in four languages.</p>
        </div>

        <div className={css.spokenStage}>
          <div className={css.spokenScreen}>
            <video ref={video} src={near ? `/landing/video/${lang}.mp4` : undefined} poster="/landing/video/poster.webp" muted={!sound} loop playsInline preload={near ? "auto" : "none"}
              onLoadedMetadata={() => { if (visible.current && !held.current) play(); }} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
              aria-label={`Example video in ${LANGS.find((l) => l.id === lang)!.say}: a coffee brand is introduced in four slides, with a voice and subtitles.`} />
            {!sound && <button type="button" className={css.hear} onClick={() => hear(true)}><Volume2 />Hear it speak</button>}
          </div>

          <div className={css.spokenSide}>
            <div className={css.langs} role="group" aria-label="Language of the voice">{LANGS.map((l) => <button key={l.id} type="button" lang={l.id} aria-pressed={l.id === lang} aria-label={l.say} onClick={() => { setLang(l.id); held.current = false; }}>{l.name}</button>)}</div>
            <ol ref={list} className={css.lines} lang={lang} key={lang}>{film.cues.map((c, i) => <li key={c.s}><button type="button" aria-current={i === now} className={cn(i < now && css.said)} onClick={() => go(c.s)}>{c.t}</button></li>)}</ol>
          </div>
        </div>

        <div className={css.waveRow}>
          <button type="button" className={css.round} onClick={() => { if (playing) { held.current = true; video.current!.pause(); } else play(); }} aria-label={playing ? "Pause" : "Play"}>{playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button>
          <div className={css.wave}>
            <svg viewBox={`0 0 ${film.wave.length * 6} 100`} preserveAspectRatio="none" aria-hidden><defs><clipPath id={clip}><rect ref={done} width="0" height="100" /></clipPath></defs><g opacity=".34"><Wave bars={film.wave} /></g><g clipPath={`url(#${clip})`}><Wave bars={film.wave} /></g></svg>
            <input ref={range} type="range" min={0} max={film.seconds} step={0.1} defaultValue={0} aria-label="Position in the video" onInput={(e) => go(+e.currentTarget.value)} onPointerUp={(e) => e.currentTarget.blur()} />
          </div>
          <span ref={time} className={css.clock}>0:00</span>
          <button type="button" className={css.round} onClick={() => { if (sound) hear(false); else hear(true); }} aria-label={sound ? "Turn the sound off" : "Turn the sound on"}>{sound ? <Volume2 /> : <VolumeX />}</button>
        </div>

        <dl className={css.spokenFacts}>
          <div><dt>No script to write</dt><dd>It writes the narration from your slides and notes. You can change every word before the video is made.</dd></div>
          <div><dt>Nothing to record</dt><dd>Choose from four voices and 15 languages. The subtitles match the voice, sentence by sentence.</dd></div>
          <div><dt>Nothing to edit</dt><dd>Points appear as they are spoken, and the music steps back for the voice. You download a Full HD video.</dd></div>
        </dl>
        <p className={css.spokenNote}>These are real videos made by the Video Maker, for an invented coffee brand. It works with Visora presentations, PowerPoint and PDF. An outside AI service writes and speaks the text, and Visora does not store your video. Part of <a href="#pricing">Premium</a>, and your first video is free.</p>
      </div>
    </section>
  );
};
