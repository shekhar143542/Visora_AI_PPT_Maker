import React from "react";
import Image from "next/image";
import Link from "next/link";
import { SignedIn, SignedOut } from "@clerk/nextjs";
import { Download, PenLine, Sparkles } from "lucide-react";
import { FREE, PREMIUM_SLIDES } from "@/lib/plan";
import { TEMPLATES } from "@/lib/templates/catalog";
import { cn } from "@/lib/utils";
import { CriticDemo } from "./CriticDemo";
import { EndSlide, Numbers, TemplateWall, Themes } from "./Sections";
import { RehearsalFilm, Tour } from "./Tour";
import { VideoDemo } from "./VideoDemo";
import { Waves } from "./Waves";
import css from "./landing.module.css";

const Start: React.FC<{ className?: string; short?: boolean }> = ({ className, short }) => (
  <>
    <SignedOut><Link href="/sign-up" className={cn(css.cta, className)}>{short ? "Start free" : "Make your first deck"}</Link></SignedOut>
    <SignedIn><Link href="/dashboard" className={cn(css.cta, className)}>Open Visora</Link></SignedIn>
  </>
);

const FORMATS = [
  ["PowerPoint", "Editable text, tables and charts, with your speaker notes"],
  ["PDF", "For sharing and printing"],
  ["Images", "One PNG for every slide"],
  ["Web page", "One file that plays in any browser"],
];

const CARDS = [
  { icon: PenLine, title: "Prompt to deck", text: "Type an idea, get a full deck", note: "Or start from your own outline" },
  { icon: Sparkles, title: "AI-powered slides", text: "Words, layouts, charts and pictures", note: "Written while you watch" },
  { icon: Download, title: "Export and share", text: "Download it, or present it live", note: "PowerPoint, PDF, images, web page" },
];

export const Landing: React.FC = () => (
  <div className={css.page}>
    <header className={css.nav}>
      <div className={css.wrap}>
        <Link href="/" className={css.brand}><Image src="/landing/logo.webp" alt="" width={34} height={34} priority />Visora</Link>
        <nav className={css.links} aria-label="Main"><a href="#tour">How it works</a><a href="#critic">AI Critic</a><a href="#rehearsal">Rehearsal</a><a href="#video">Video</a><a href="#themes">Themes</a><a href="#templates">Templates</a><a href="#pricing">Pricing</a></nav>
        <div className={css.right}><SignedOut><Link href="/sign-in" className={css.quiet}>Sign in</Link></SignedOut><Start short className={css.small} /></div>
      </div>
    </header>

    <main>
      <section className={css.hero}>
        <Waves />
        <div className={cn(css.wrap, css.heroTop)}>
          <h1><span>Say what it’s about.</span><span>Visora builds the slides.</span></h1>
          <div className={css.heroSide}>
            <p className={css.lead}>Describe your topic and watch a complete presentation get written, designed and illustrated in front of you. Then change anything you like.</p>
            <div className={css.actions}><SignedOut><p className={css.small}>Your first {FREE.created} are free</p></SignedOut><Start /></div>
          </div>
        </div>
        <Tour />
      </section>

      <section className={css.idea}>
        <div className={cn(css.wrap, css.ideaGrid)}>
          <div><h2>From a prompt to a presentation</h2><p className={css.lead}>One idea is enough to begin. Visora takes it through the outline, the design and the finished file, and you stay in charge at every step.</p></div>
          <div className={css.stack}>{CARDS.map(({ icon: Icon, title, text, note }) => <div key={title} className={css.card}><h3><span><Icon /></span>{title}</h3><p>{text}</p><p>{note}</p></div>)}</div>
        </div>
      </section>

      <CriticDemo />

      <section id="rehearsal" className={css.rehearsal}>
        <div className={cn(css.wrap, css.rehearsalHead)}>
          <h2>Your slides are ready. <br />Now get you ready.</h2>
          <p className={css.lead}>Practise out loud with the AI Rehearsal Coach. It listens to every word, compares it with your slides, and tells you exactly what to change before the real audience sits down.</p>
        </div>
        <RehearsalFilm />
        <div className={css.wrap}>
          <dl className={css.rehearsalFacts}>
            <div><dt>It counts what you can’t hear</dt><dd>Filler words, words a minute, silences over three seconds, and the time you spend on each slide.</dd></div>
            <div><dt>It knows your slides</dt><dd>You see which points you explained, which you left out, and where you only read aloud.</dd></div>
            <div><dt>It prepares you for questions</dt><dd>Three questions your audience may ask after exactly this talk, with a hint for each answer.</dd></div>
          </dl>
          <p className={css.rehearsalNote}>Works with Visora presentations, PowerPoint and PDF. An outside AI service writes down what you say, and Visora does not keep the recording. Part of <a href="#pricing">Premium</a>.</p>
        </div>
      </section>

      <VideoDemo />
      <Themes />
      <Numbers />

      <section className={css.editor}>
        <div className={css.wrap}>
          <div className={css.editorHead}><h2>AI gets it started. You finish it.</h2><p className={css.lead}>Every title, picture, chart and shape is a separate object. Move it, restyle it, replace it or delete it, the way you would in any serious slide editor.</p></div>
          <div className={css.shotBig}><Image src="/landing/editor.webp" width={2400} height={1350} sizes="(max-width: 640px) 170vw, 1320px" alt="The Visora editor with a slide open, its title selected, and layout, transition and theme controls beside it" /></div>
          <div className={css.pair}>
            <div className={css.crop}><Image src="/landing/ask.webp" width={1400} height={1050} sizes="(max-width: 960px) 100vw, 720px" alt="The Ask AI panel open over a slide, with quick actions and a box for your own instruction" /></div>
            <div><h3>Ask for the change instead of making it</h3><p className={css.lead}>Select one object or work on the whole slide, then say what you want. If you don’t like the result, undo it.</p>
              <ul className={css.asks}><li>Make every text noticeably shorter</li><li>Translate this slide to Telugu</li><li>Turn this into a timeline with four steps</li></ul></div>
          </div>
        </div>
      </section>

      <TemplateWall />

      <section className={css.formats}>
        <div className={css.wrap}><h2>Take it with you</h2>
          <dl>{FORMATS.map(([name, text]) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl></div>
      </section>

      <section id="pricing" className={cn(css.light, css.plans)}>
        <div className={css.wrap}><h2>Start without paying</h2>
          <div className={css.plansGrid}>
            <div className={css.plan}><h3>Free</h3><p>Enough to make something real.</p>
              <ul><li>Presentations<b>{FREE.created} in total</b></li><li>Templates<b>{FREE.templates.length} of {TEMPLATES.length}</b></li><li>Slides in an AI presentation<b>Up to {FREE.slides}</b></li><li>AI pictures<b>Up to {FREE.pictures}</b></li><li>AI edits<b>{FREE.aiEdits} in total</b></li><li>All export formats<b>Included</b></li></ul>
              <Start short className={css.onLight} /></div>
            <div className={css.plan}><h3>Premium</h3><p>For people who present all the time.</p>
              <ul><li>Presentations<b>Unlimited</b></li><li>Templates<b>All {TEMPLATES.length}</b></li><li>Slides in an AI presentation<b>Up to {PREMIUM_SLIDES}</b></li><li>AI pictures<b>About half the slides</b></li><li>AI edits<b>Unlimited</b></li><li>AI Presentation Critic<b>Included</b></li><li>AI Rehearsal Coach<b>Included</b></li><li>AI Video Maker<b>Included</b></li><li>All export formats<b>Included</b></li></ul>
              <p className={css.soon}>Not on sale yet</p></div>
          </div></div>
      </section>

      <section className={css.end}>
        <Waves />
        <div className={css.wrap}><h2>What are you presenting next?</h2><Start /></div>
        <EndSlide />
      </section>
    </main>

    <footer className={css.foot}><div className={css.wrap}><span className={css.brand}>Visora</span><span>AI presentation maker</span><nav aria-label="Footer"><a href="#templates">Templates</a><a href="#pricing">Pricing</a><Link href="/sign-in">Sign in</Link></nav></div></footer>
  </div>
);
