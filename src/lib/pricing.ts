import { FREE, PREMIUM_PICTURES, PREMIUM_SLIDES } from "@/lib/plan";
import { TEMPLATES } from "@/lib/templates/catalog";
import { LANGUAGES, MAX_SLIDES as VIDEO_SLIDES, VOICES } from "@/lib/video/types";
import { MAX_SLIDES as CRITIC_SLIDES } from "@/lib/critic/types";
import { MAX_MINUTES } from "@/lib/rehearsal/types";

/** true: included. false: not part of the plan. Text: how much. */
type Cell = string | boolean;
export interface Row { name: string; note?: string; free: Cell; premium: Cell; /** Also shown in the small window inside the app. */ short?: boolean }
export interface Group { title: string; text: string; rows: Row[] }

/** Everything the two plans include. The numbers come from the same places the server checks. */
export const GROUPS: Group[] = [
  { title: "Create", text: "From an idea to a finished deck", rows: [
    { name: "Presentations", note: "Made with AI, from a template or from your own outline", free: `${FREE.created} in total`, premium: "Unlimited", short: true },
    { name: "AI presentations", note: "The AI writes and designs every slide", free: `${FREE.generations} in total`, premium: "Unlimited", short: true },
    { name: "AI outlines", free: `${FREE.outlines} in total`, premium: "Unlimited", short: true },
    { name: "Slides in an AI presentation", free: `Up to ${FREE.slides}`, premium: `Up to ${PREMIUM_SLIDES}`, short: true },
    { name: "AI pictures in a presentation", free: `Up to ${FREE.pictures}`, premium: `Up to ${PREMIUM_PICTURES}`, short: true },
    { name: "Templates", free: `${FREE.templates.length} of ${TEMPLATES.length}`, premium: `All ${TEMPLATES.length}`, short: true },
    { name: "Personalise a template with AI", note: "Type your topic and every slide is rewritten for it", free: false, premium: true, short: true },
  ] },
  { title: "Edit and present", text: "The full slide editor", rows: [
    { name: "Every theme and layout", free: true, premium: true },
    { name: "Charts and tables with your own numbers", free: true, premium: true },
    { name: "AI edits", note: "Ask for a change to one object or a whole slide", free: `${FREE.aiEdits} in total`, premium: "Unlimited", short: true },
    { name: "Create single pictures with AI", free: false, premium: true, short: true },
    { name: "Present full screen, with speaker notes", free: true, premium: true },
    { name: "Download as PowerPoint, PDF, images or web page", free: true, premium: true },
  ] },
  { title: "AI Presentation Critic", text: "Finds the mistakes before your audience does", rows: [
    { name: "Review a PowerPoint, PDF or Visora deck", note: "Every slide is checked, with a score out of 100", free: false, premium: `Up to ${CRITIC_SLIDES} slides`, short: true },
    { name: "Rebuild weak slides", free: false, premium: true },
    { name: "Share the review with a link", note: "Readers need no Visora account", free: false, premium: true },
  ] },
  { title: "AI Rehearsal Coach", text: "Listens while you practise", rows: [
    { name: "Rehearse out loud", free: "1 free try", premium: `Up to ${MAX_MINUTES} minutes each time`, short: true },
    { name: "Speed, pauses, filler words and time on each slide", free: "In your free try", premium: true },
    { name: "Advice for each slide and likely questions", free: "In your free try", premium: true },
    { name: "Save the report as PDF", free: "In your free try", premium: true },
  ] },
  { title: "AI Video Maker", text: "Your slides, narrated", rows: [
    { name: "Turn a presentation into a video", note: "About ten minutes of speech at most", free: "1 free try", premium: `Up to ${VIDEO_SLIDES} slides`, short: true },
    { name: "Voices", free: "In your free try", premium: `${VOICES.length} voices, ${LANGUAGES.length - 1} languages` },
    { name: "Subtitles, music and animated text", free: "In your free try", premium: true },
    { name: "Full HD video and subtitle file", free: "In your free try", premium: true },
  ] },
];
