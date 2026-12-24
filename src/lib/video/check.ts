/** How well a recording agrees with its script, from 0 to 1, whatever the language. Numbers may be written in digits or words, so they do not count. */
const letters = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{M}]/gu, "");
const pieces = (s: string, n: number) => { const m = new Map<string, number>(); for (let i = 0; i + n <= s.length; i++) { const k = s.slice(i, i + n); m.set(k, (m.get(k) ?? 0) + 1); } return m; };
const dice = (a: string, b: string) => {
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const x = pieces(a, 2), y = pieces(b, 2);
  let same = 0;
  x.forEach((n, k) => { same += Math.min(n, y.get(k) ?? 0); });
  return (2 * same) / (a.length + b.length - 2);
};
/** The share of a sentence that was heard. Five letters in a row are hardly ever found by chance. */
const said = (sentence: string, heard: Map<string, number>) => {
  const own = [...pieces(sentence, 5).keys()];
  return own.length ? own.filter((k) => heard.has(k)).length / own.length : 1;
};

export const alike = (wanted: string, heard: string): number => {
  const a = letters(wanted), b = letters(heard), n = 40;
  // Extra words at the start or missing words at the end are only a small part of a long text, so both ends are compared on their own.
  const whole = Math.min(dice(a, b), dice(a.slice(0, n), b.slice(0, n)) + 0.2, dice(a.slice(-n), b.slice(-n)) + 0.2);
  // A skipped sentence is easy to miss as well, so every single one has to be found.
  const found = pieces(b, 5);
  const skipped = [...new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(wanted)].map((s) => letters(s.segment)).some((s) => s.length >= 9 && said(s, found) < 0.25);
  return skipped ? Math.min(0.5, whole) : whole;
};
