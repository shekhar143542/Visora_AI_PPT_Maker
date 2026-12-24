"use client";

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { SlideView } from "@/components/deck/SlideView";
import { buildSlide } from "@/lib/deck/layouts";
import { getPalette, isDark, mix } from "@/lib/deck/palette";
import { featuredThemes, themeByName } from "@/lib/deck/themes";
import type { DeckSlide } from "@/lib/deck/types";
import { templateDeck, TEMPLATES, type Template } from "@/lib/templates";
import type { Theme } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EMBER, EMBER_MONTHS, EMBER_VALUES, orders } from "./ember";
import css from "./landing.module.css";

/** Real slides are heavy to draw, so they wait until they are about to be seen. */
export const Slide: React.FC<{ slide: DeckSlide; theme: Theme; className?: string }> = ({ slide, theme, className }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "500px" });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} aria-hidden className={cn(css.slide, className)} style={{ aspectRatio: "16 / 9", background: theme.backgroundColor }}>{near && <SlideView slide={slide} theme={theme} />}</div>;
};

const CHOICES = ["Ivory Editorial", "Obsidian Gold", "Glacier", "Emerald Boardroom", "Swiss Press", "Aurora Night", "Rose Quartz", "Retro Sunset", "Neon Grid", "Botanical", "Memphis Pop", "Midnight Pearl"];

export const Themes: React.FC = () => {
  const [name, setName] = useState(CHOICES[0]);
  const theme = themeByName(name);
  const p = getPalette(theme);
  const dark = isDark(p.bg);
  return (
    <section id="themes" className={css.themes} style={{ backgroundColor: mix(p.bg, p.accent, dark ? 0.1 : 0.13), color: p.text, ["--mark" as string]: p.accent }}>
      <div className={cn(css.wrap, css.themesHead)}><h2>Change the look.<br />Keep the work.</h2><p>Fonts, colours, charts and decoration follow the theme together, so nothing has to be fixed by hand afterwards. Pick one and see.</p></div>
      <div key={name} className={cn(css.trio, css.fade)}>{EMBER.map((s) => <Slide key={s.id} slide={s} theme={theme} />)}</div>
      <div className={css.wrap}>
        <div role="radiogroup" aria-label="Theme" className={css.swatches}>
          {CHOICES.map((n) => { const t = themeByName(n), c = getPalette(t); return (
            <button key={n} type="button" role="radio" aria-checked={n === name} aria-label={n} title={n} onClick={() => setName(n)} style={{ background: c.gradient ?? c.bg, color: c.text, fontFamily: c.heading.font, fontWeight: c.heading.weight }}>Aa<i style={{ background: c.accent }} /></button>); })}
        </div>
        <p className={css.themeName} aria-live="polite">{name}, one of {featuredThemes.length} themes</p>
      </div>
    </section>
  );
};

const MAX = 600;
export const Numbers: React.FC = () => {
  const [values, setValues] = useState(EMBER_VALUES);
  const shown = useDeferredValue(values);
  const slide = useMemo(() => ({ ...buildSlide(orders(shown)), id: "orders" }), [shown]);
  const set = (i: number, v: number) => setValues((old) => old.map((x, k) => (k === i ? Math.max(0, Math.min(MAX, Math.round(v) || 0)) : x)));
  return (
    <section className={cn(css.light, css.numbers)}>
      <div className={cn(css.wrap, css.numbersGrid)}>
        <div>
          <h2>Your numbers, drawn properly</h2>
          <p className={css.lead}>Type figures in, paste them from a spreadsheet or open a CSV file. They become real charts that stay editable, even after you export to PowerPoint. Try it here.</p>
          <div className={css.inputs}>{EMBER_MONTHS.map((m, i) => (
            <label key={m}>{m}<input type="range" min={0} max={MAX} step={10} value={values[i]} onChange={(e) => set(i, +e.target.value)} aria-label={`${m}, slider`} /><input type="number" min={0} max={MAX} value={values[i]} onChange={(e) => set(i, +e.target.value)} aria-label={`${m}, bags ordered`} /></label>
          ))}</div>
        </div>
        <Slide slide={slide} theme={themeByName("Ivory Editorial")} />
      </div>
    </section>
  );
};

const Row: React.FC<{ list: Template[]; x: [string, string] }> = ({ list, x }) => {
  const ref = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const move = useTransform(scrollYProgress, [0, 1], still ? [x[0], x[0]] : x);
  return (
    <motion.div ref={ref} className={css.row} style={{ x: move }}>
      {list.map((t) => <div key={t.id} className={css.tpl}><Slide slide={templateDeck(t)[0]} theme={themeByName(t.themes[0])} /><p>{t.name}</p></div>)}
    </motion.div>
  );
};
export const TemplateWall: React.FC = () => {
  const half = Math.ceil(TEMPLATES.length / 2);
  return (
    <section id="templates" className={cn(css.light, css.wall)}>
      <div className={cn(css.wrap, css.wallHead)}><h2>Or start from something finished</h2><p className={css.lead}>{TEMPLATES.length} complete presentations for pitches, reports, lessons and events. Swap in your content, or let AI rewrite one for your topic.</p></div>
      <Row list={TEMPLATES.slice(0, half)} x={["-2%", "-34%"]} />
      <Row list={TEMPLATES.slice(half)} x={["-36%", "-4%"]} />
    </section>
  );
};

export const EndSlide: React.FC = () => <Slide slide={EMBER[1]} theme={themeByName("Obsidian Gold")} className={css.endSlide} />;
