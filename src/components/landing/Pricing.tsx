"use client";

import React, { useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { FREE, money, PREMIUM_SLIDES, PRICE } from "@/lib/plan";
import { GROUPS, type Row } from "@/lib/pricing";
import { TEMPLATES } from "@/lib/templates/catalog";
import { cn } from "@/lib/utils";
import css from "./landing.module.css";

const HAS = {
  free: [`${FREE.created} presentations, ${FREE.generations} of them written by AI`, `${FREE.outlines} AI outlines and ${FREE.aiEdits} AI edits`, `${FREE.templates.length} templates and every theme`, "1 rehearsal and 1 video to try", "Download as PowerPoint, PDF, images or web page"],
  premium: [`Unlimited presentations, with up to ${PREMIUM_SLIDES} AI slides each`, `All ${TEMPLATES.length} templates, personalised with AI`, "AI Critic: find and repair weak slides", "Rehearsal Coach: practise and get a score", "Video Maker: narrated videos of your slides"],
};
const ASKED: [string, string][] = [
  ["Can I buy Premium today?", "Not yet. The price shown is the planned one and may still change before Premium goes on sale. You can start with the Free plan now."],
  ["Do I need a card for the Free plan?", "No. You only sign up. The Free plan has no end date."],
  ["What happens when I have made my free presentations?", `You can still open, edit, present and download them. You only can’t create another one. Deleting a presentation does not give one back.`],
  ["Does “unlimited” have any limits?", "You can create and edit as much as you like. The most natural AI voices for videos have a daily limit that everyone shares. When it is reached, you can use an English backup voice, or make the video with subtitles and music."],
  ["Do you keep my voice or my videos?", "No. Rehearsal recordings and finished videos are not stored by Visora. Outside AI services process your slides, your scripts and your rehearsal recordings to do their work."],
  ["Can I use my slides without Visora?", "Yes, on both plans. Download them as PowerPoint, and every text, table and chart can still be edited there."],
];

const Cell: React.FC<{ v: Row["free"] }> = ({ v }) => (v === true ? <><Check aria-hidden /><span className={css.hidden}>Included</span></> : v === false ? <><Minus aria-hidden /><span className={css.hidden}>Not included</span></> : <>{v}</>);

export const Pricing: React.FC<{ start: React.ReactNode }> = ({ start }) => {
  const [yearly, setYearly] = useState(true);
  const saved = PRICE.month * 12 - PRICE.year;
  return (
    <section id="pricing" className={cn(css.light, css.plans)}>
      <div className={css.wrap}>
        <div className={css.priceHead}>
          <div><h2>Start free. See exactly what Premium adds.</h2></div>
          <div className={css.period} role="group" aria-label="Show the Premium price">
            <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>Monthly</button>
            <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)}>Yearly<span>Save {Math.round((saved / (PRICE.month * 12)) * 100)}%</span></button>
          </div>
        </div>

        <div className={css.plansGrid}>
          <div className={css.plan}>
            <h3>Free</h3><p>Enough to make something real.</p>
            <p className={css.price}><b>{money(0)}</b><span>No card, no end date</span></p>
            <ul className={css.has}>{HAS.free.map((t) => <li key={t}><Check aria-hidden />{t}</li>)}</ul>
            {start}
          </div>
          <div className={css.plan}>
            <h3>Premium</h3><p>For people who present all the time.</p>
            <p className={css.price} aria-live="polite"><b key={String(yearly)}>{money(yearly ? PRICE.year / 12 : PRICE.month)}</b><span>a month{yearly && <><br />{money(PRICE.year)} paid once a year, {money(saved)} less</>}</span></p>
            <ul className={css.has}>{HAS.premium.map((t) => <li key={t}><Check aria-hidden />{t}</li>)}</ul>
            <p className={css.soon}>Planned price. Premium is not on sale yet.</p>
          </div>
        </div>

        <h3 className={css.compareTitle}>Compare the plans</h3>
        <table className={css.compare}>
          <thead><tr><th scope="col"><span className={css.hidden}>Feature</span></th><th scope="col">Free</th><th scope="col">Premium</th></tr></thead>
          {GROUPS.map((g) => (
            <tbody key={g.title}>
              <tr className={css.group}><th scope="rowgroup" colSpan={3}>{g.title}<span>{g.text}</span></th></tr>
              {g.rows.map((r) => <tr key={r.name}><th scope="row">{r.name}{r.note && <span>{r.note}</span>}</th><td><Cell v={r.free} /></td><td><Cell v={r.premium} /></td></tr>)}
            </tbody>
          ))}
        </table>

        <div className={css.asked}>
          <h3>Good to know</h3>
          <div>{ASKED.map(([q, a]) => <details key={q}><summary>{q}<Plus aria-hidden /></summary><p>{a}</p></details>)}</div>
        </div>
      </div>
    </section>
  );
};
