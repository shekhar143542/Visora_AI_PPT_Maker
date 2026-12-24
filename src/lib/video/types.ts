export const VIDEO_LOCKED = "The Video Maker is part of Premium. It turns your slides into a narrated video with subtitles and music.";

/** The narration comes as 24 kHz mono sound. */
export const VOICE_RATE = 24_000;
export const MAX_SLIDES = 30;
/** For all slides together: about ten minutes of speech. */
export const MAX_SCRIPT = 9000;
export const MAX_SAY = 1500;
/** One request to the voice. Longer texts make the voice drift. */
export const MAX_REQUEST = 3400;

export const VOICES = [
  { id: "Sulafat", name: "Warm", who: "Female voice" },
  { id: "Kore", name: "Confident", who: "Female voice" },
  { id: "Charon", name: "Calm", who: "Male voice" },
  { id: "Puck", name: "Lively", who: "Male voice" },
] as const;
export type VoiceId = (typeof VOICES)[number]["id"];

export const LANGUAGES = ["Same as my slides", "English", "Hindi", "Telugu", "Tamil", "Kannada", "Malayalam", "Marathi", "Bengali", "Gujarati", "Spanish", "French", "German", "Portuguese", "Arabic", "Japanese"] as const;
export const LENGTHS = { short: "Short", normal: "Normal", long: "Detailed" } as const;
export type Length = keyof typeof LENGTHS;
export const MUSIC = { none: "No music", calm: "Calm", bright: "Bright", focus: "Focus", own: "My own file" } as const;
export type Music = keyof typeof MUSIC;
export const TRANSITIONS = { fade: "Fade", slide: "Slide", zoom: "Zoom", none: "Cut" } as const;
export type Change = keyof typeof TRANSITIONS;

export interface Options { voice: VoiceId | "none"; music: Music; subtitles: boolean; animate: boolean; change: Change }
export interface Cue { start: number; end: number; text: string }
/** The speech for one slide. The cues are the subtitles, timed inside this clip. */
export interface Clip { pcm: Int16Array; cues: Cue[] }
