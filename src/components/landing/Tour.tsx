"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import css from "./landing.module.css";
import rehearsal from "./rehearsal.json";
import tour from "./tour.json";

interface Film { id: string; src: string; poster: string; label: string; seconds: number; chapters: { name: string; t: number; text: string }[] }
const chaptersOf = (data: typeof tour, words: Record<string, string>) => data.chapters.map((c) => ({ ...c, text: words[c.name] }));

/** A film of the app itself. The chapters follow the video and jump to their part of it. */
const FilmPlayer: React.FC<Film & { lazy?: boolean }> = ({ id, src, poster, label, seconds, chapters, lazy }) => {
  const video = useRef<HTMLVideoElement>(null);
  const bars = useRef<(HTMLElement | null)[]>([]);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const paused = useRef(false);
  const visible = useRef(false);
  /** A film further down the page is only fetched when the visitor comes near it. */
  const [near, setNear] = useState(!lazy);

  useEffect(() => {
    const v = video.current!;
    // People who prefer less motion start it themselves.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) paused.current = true;
    const io = new IntersectionObserver(([e]) => {
      visible.current = e.isIntersecting;
      if (e.isIntersecting && !paused.current) v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.25 });
    io.observe(v);
    const close = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); close.disconnect(); } }, { rootMargin: "900px" });
    close.observe(v);
    let frame = 0;
    const tick = () => {
      const t = v.currentTime;
      let now = 0;
      chapters.forEach((c, i) => {
        const end = chapters[i + 1]?.t ?? seconds;
        if (t >= c.t) now = i;
        const bar = bars.current[i];
        if (bar) bar.style.transform = `scaleX(${Math.min(1, Math.max(0, (t - c.t) / (end - c.t)))})`;
      });
      setAt(now);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { io.disconnect(); close.disconnect(); cancelAnimationFrame(frame); };
  }, [chapters, seconds]);

  const play = () => { paused.current = false; video.current!.play().catch(() => {}); };
  const toggle = () => {
    if (video.current!.paused) play();
    else { paused.current = true; video.current!.pause(); }
  };
  return (
    <div id={id} className={cn(css.wrap, css.film)}>
      <div className={css.screen}>
        <video ref={video} src={near ? src : undefined} poster={poster} muted loop playsInline preload={near ? "metadata" : "none"} onLoadedMetadata={() => { if (visible.current && !paused.current) play(); }} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          aria-label={label} />
        <button type="button" className={cn(css.play, !playing && css.on)} onClick={toggle} aria-label={playing ? "Pause the video" : "Play the video"}>{playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button>
      </div>
      <div className={css.chapters} style={{ "--count": chapters.length } as React.CSSProperties}>
        {chapters.map((c, i) => (
          <button key={c.name} type="button" className={cn(i === at && css.on)} aria-current={i === at} onClick={() => { video.current!.currentTime = c.t + 0.02; play(); }}>
            <i ref={(el) => { bars.current[i] = el; }} /><b>{c.name}</b><span>{c.text}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

const TOUR: Film = {
  id: "tour", src: "/landing/tour.mp4", poster: "/landing/tour.webp", seconds: tour.seconds,
  label: "Screen recording: a topic is typed into Visora, an outline appears, a theme is chosen, the slides write themselves, then they are edited and presented.",
  chapters: chaptersOf(tour, {
    Describe: "Type what the presentation is about.", Outline: "Check the points before any slide exists.", Style: "Try themes on until one fits.",
    Generate: "Watch every slide being written.", Edit: "Change the words, charts and look.", Present: "Go full screen, straight from the browser.",
  }),
};
export const Tour: React.FC = () => <FilmPlayer {...TOUR} />;

const REHEARSAL: Film = {
  id: "rehearsal-film", src: "/landing/rehearsal.mp4", poster: "/landing/rehearsal.webp", seconds: rehearsal.seconds,
  label: "Film: someone rehearses four slides aloud. Subtitles mark every um, a long silence is counted, and a report shows the score, advice and likely questions. A second try scores higher.",
  chapters: chaptersOf(rehearsal, {
    Speak: "Your slides, your notes and a calm clock.", Slip: "Every um and every long silence is noticed.", Report: "Time, speed and pauses, measured exactly.",
    Improve: "Advice for this talk, slide by slide.", Repeat: "Try again and watch the score change.",
  }),
};
export const RehearsalFilm: React.FC = () => <FilmPlayer {...REHEARSAL} lazy />;
