"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import css from "./landing.module.css";
import tour from "./tour.json";

const WORDS: Record<string, string> = {
  Describe: "Type what the presentation is about.",
  Outline: "Check the points before any slide exists.",
  Style: "Try themes on until one fits.",
  Generate: "Watch every slide being written.",
  Edit: "Change the words, charts and look.",
  Present: "Go full screen, straight from the browser.",
};

/** A recording of the app itself. The chapters follow the video and jump to their part of it. */
export const Tour: React.FC = () => {
  const video = useRef<HTMLVideoElement>(null);
  const bars = useRef<(HTMLElement | null)[]>([]);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const paused = useRef(false);

  useEffect(() => {
    const v = video.current!;
    // People who prefer less motion start it themselves.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) paused.current = true;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !paused.current) v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.25 });
    io.observe(v);
    let id = 0;
    const tick = () => {
      const t = v.currentTime;
      let now = 0;
      tour.chapters.forEach((c, i) => {
        const end = tour.chapters[i + 1]?.t ?? tour.seconds;
        if (t >= c.t) now = i;
        const bar = bars.current[i];
        if (bar) bar.style.transform = `scaleX(${Math.min(1, Math.max(0, (t - c.t) / (end - c.t)))})`;
      });
      setAt(now);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => { io.disconnect(); cancelAnimationFrame(id); };
  }, []);

  const play = () => { paused.current = false; video.current!.play().catch(() => {}); };
  const toggle = () => {
    if (video.current!.paused) play();
    else { paused.current = true; video.current!.pause(); }
  };
  return (
    <div id="tour" className={cn(css.wrap, css.film)}>
      <div className={css.screen}>
        <video ref={video} src="/landing/tour.mp4" poster="/landing/tour.webp" muted loop playsInline preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          aria-label="Screen recording: a topic is typed into Visora, an outline appears, a theme is chosen, the slides write themselves, then they are edited and presented." />
        <button type="button" className={cn(css.play, !playing && css.on)} onClick={toggle} aria-label={playing ? "Pause the video" : "Play the video"}>{playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button>
      </div>
      <div className={css.chapters}>
        {tour.chapters.map((c, i) => (
          <button key={c.name} type="button" className={cn(i === at && css.on)} aria-current={i === at} onClick={() => { video.current!.currentTime = c.t + 0.02; play(); }}>
            <i ref={(el) => { bars.current[i] = el; }} /><b>{c.name}</b><span>{WORDS[c.name]}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
