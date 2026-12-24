"use client";

import React, { useMemo, useRef, useState } from "react";
import { ArrowRight, Check, RotateCcw, UserRound, WandSparkles } from "lucide-react";
import { Marks } from "@/components/critic/parts";
import { drawSlide } from "@/lib/critic/design";
import { slideScore } from "@/lib/critic/measure";
import { CHECKS, type Finding, type Spot } from "@/lib/critic/types";
import { makeText } from "@/lib/deck/layouts";
import { themeByName } from "@/lib/deck/themes";
import type { DeckSlide } from "@/lib/deck/types";
import { cn } from "@/lib/utils";
import { Slide } from "./Sections";
import css from "./landing.module.css";

/** A worked example with an invented company. It is drawn and scored by the Critic's own code, but asks no AI. */
const POINTS = [
  "GreenRoute operates 42 electric vans across three cities in the northern region and serves both small shops and larger retailers",
  "Our customers include 310 shops, and the number has been growing steadily since we first opened our doors in 2021 with only 4 vans",
  "We deliver around 18,500 parcels every week, and the majority of them arrive at the customer on the very same day",
  "Average delivery cost is 3.20 euros per parcel, which is lower than the 4.10 euros that we paid in the previous year",
  "Our drivers is full-time employees and recieve training twice a year",
  "We are the world’s leading green delivery company",
  "Customers can follow every parcel in our own mobile app, which has already been downloaded 27,000 times since the launch",
  "The warehouse in Lund has a floor area of 2,400 square metres and is open around the clock on every day of the week",
];
const LONG = 85, SHORT = 47;
const rows: Spot[] = [];
POINTS.forEach((p) => { const last = rows[rows.length - 1]; rows.push({ x: 84, y: last ? last.y + last.h : 146, w: 1112, h: p.length > 80 ? LONG : SHORT }); });
const span = (a: number, b: number): Spot => ({ ...rows[a], h: rows[b].y + rows[b].h - rows[a].y });

const FOUND: (Finding & { fixed: string })[] = [
  { id: "a", check: "crowded", level: "minor", problem: "Too many full sentences to take in quickly.", advice: "", fix: "auto", spots: [span(0, 3)], fixed: "Split into two clear slides" },
  { id: "b", check: "language", level: "minor", problem: "Two writing mistakes in one line.", advice: "", fix: "auto", spots: [rows[4]], corrections: [{ wrong: "drivers is", right: "drivers are" }, { wrong: "recieve", right: "receive" }], fixed: "Corrected both mistakes" },
  { id: "c", check: "facts", level: "minor", problem: "“The world’s leading” is a big claim without a source.", advice: "", fix: "you", spots: [rows[5]], fixed: "Kept your words. Only you can add the source" },
  { id: "d", check: "crowded", level: "major", problem: "The last point is cut off at the bottom of the slide.", advice: "", fix: "auto", spots: [rows[7]], fixed: "Everything fits, and every number is still there" },
];
const BEFORE = slideScore(FOUND), AFTER = slideScore(FOUND.filter((f) => f.fix === "you"));

const original = (): DeckSlide => {
  const style = { font: "Helvetica, Arial, sans-serif", color: "#1a1a1a", animation: "none" as const };
  return {
    id: "critic-before", slideName: "Overview", slideOrder: 1, type: "blank", content: { id: "c", type: "blank", name: "blank", content: "" }, background: { color: "#ffffff" },
    elements: [makeText([84, 44, 1112, 80], "Overview", { ...style, size: 58, align: "center" }), ...POINTS.map((p, i) => makeText([rows[i].x, rows[i].y, rows[i].w, rows[i].h], p, { ...style, size: 31, lineHeight: 1.25, list: "bullet" }))],
  } as DeckSlide;
};
const improved = () => [
  drawSlide({ layout: "stats", title: "GreenRoute at a glance", items: [
    { value: "42", title: "Electric vans", text: "In three cities in the northern region." }, { value: "310", title: "Shops served", text: "Growing since 2021, when we started with 4 vans." },
    { value: "18,500", title: "Parcels a week", text: "Most arrive on the same day." }, { value: "€3.20", title: "Cost per parcel", text: "Down from €4.10 the year before." },
  ] }, 1, []),
  drawSlide({ layout: "cards", title: "How we work", items: [
    { title: "Drivers", text: "Full-time employees who receive training twice a year.", icon: "users" }, { title: "Warehouse", text: "2,400 square metres in Lund, open around the clock.", icon: "building" },
    { title: "App", text: "Customers follow every parcel. 27,000 downloads.", icon: "smartphone" }, { title: "Our position", text: "The world’s leading green delivery company.", icon: "leaf" },
  ] }, 2, []),
];

export const CriticDemo: React.FC = () => {
  const [fixed, setFixed] = useState(false);
  const [page, setPage] = useState(0);
  const [active, setActive] = useState<string | null>(null);
  const before = useMemo(original, []);
  const after = useMemo(improved, []);
  const plain = themeByName("Porcelain"), theme = themeByName("Glacier");
  const score = fixed ? AFTER : BEFORE;
  const stage = useRef<HTMLDivElement>(null);
  const toggle = () => {
    setFixed(!fixed); setPage(0); setActive(null);
    // On a phone the slide is above the button, so bring it back into view.
    if (stage.current && stage.current.getBoundingClientRect().top < 60) stage.current.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  return (
    <section id="critic" className={cn(css.light, css.critic)}>
      <div className={css.wrap}>
        <div className={css.criticHead}>
          <h2>Find the mistakes before your audience does</h2>
          <p className={css.lead}>Give the AI Critic a presentation you already have. It reads every slide the way your audience will, marks what is wrong, and rebuilds the weak slides for you. Try it on this one.</p>
        </div>

        <div className={css.criticDemo}>
          <div>
            <div ref={stage} className={css.criticStage}>
              <div className={cn(css.criticLayer, !fixed && css.shown)} aria-hidden={fixed}><Slide slide={before} theme={plain} /><Marks findings={FOUND} active={active} /></div>
              {after.map((s, i) => <div key={s.slideName} className={cn(css.criticLayer, fixed && page === i && css.shown)} aria-hidden={!fixed || page !== i}><Slide slide={s} theme={theme} /></div>)}
            </div>
            <div className={css.criticTabs} role="group" aria-label="Slides">
              {fixed ? after.map((s, i) => <button key={s.slideName} type="button" aria-pressed={page === i} onClick={() => setPage(i)}>{`After, slide ${i + 1} of ${after.length}`}</button>) : <span>Before. An example slide with four marked problems</span>}
            </div>
          </div>

          <div className={css.criticPanel}>
            <div className={css.criticScore}><b key={score}>{score}</b><span>{fixed ? <>of 100<br />was {BEFORE}</> : <>of 100<br />needs a lot of work</>}</span></div>
            <ol aria-live="polite">{FOUND.map((f, n) => {
              const solved = fixed && f.fix === "auto";
              return (
                <li key={f.id} onMouseEnter={() => setActive(f.id)} onMouseLeave={() => setActive(null)} className={cn(solved && css.solved)}>
                  <span className={cn(css.dot, f.level === "major" && css.serious, solved && css.done)}>{solved ? <Check /> : fixed ? <UserRound /> : n + 1}</span>
                  <div><p>{fixed ? f.fixed : f.problem}</p>
                    {!fixed && f.corrections && <p className={css.words}>{f.corrections.map((c) => <span key={c.wrong}><s>{c.wrong}</s><ArrowRight aria-label="should be" /><b>{c.right}</b></span>)}</p>}</div>
                </li>
              );
            })}</ol>
            <button type="button" className={cn(css.cta, fixed ? css.again : css.onLight)} onClick={toggle}>{fixed ? <RotateCcw size={17} /> : <WandSparkles size={17} />}{fixed ? "Show the original" : "Fix all issues"}</button>
          </div>
        </div>

        <ul className={css.asks8} aria-label="What the Critic checks">{CHECKS.map((c) => <li key={c.id}>{c.asks}</li>)}</ul>

        <dl className={css.criticFacts}>
          <div><dt>Bring any deck</dt><dd>PowerPoint, PDF, or one you made in Visora. Your original is never changed.</dd></div>
          <div><dt>Keep every point</dt><dd>A rewrite that loses a number or a diagram is thrown away. What no longer fits goes to your speaker notes.</dd></div>
          <div><dt>Share the report</dt><dd>Send a link that opens without an account, or save it as a PDF. Stop sharing whenever you like.</dd></div>
        </dl>
        <p className={css.criticNote}>The AI Critic is part of <a href="#pricing">Premium</a>.</p>
      </div>
    </section>
  );
};
