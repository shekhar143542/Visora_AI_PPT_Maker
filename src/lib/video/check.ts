/** How well two texts agree, from 0 to 1, whatever the language. Numbers may be written in digits or words, so they do not count. */
const letters = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{M}]/gu, "");
const pairs = (s: string) => { const m = new Map<string, number>(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) ?? 0) + 1); } return m; };
const dice = (a: string, b: string) => {
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const x = pairs(a), y = pairs(b);
  let same = 0;
  x.forEach((n, k) => { same += Math.min(n, y.get(k) ?? 0); });
  return (2 * same) / (a.length + b.length - 2);
};
export const alike = (wanted: string, heard: string): number => {
  const a = letters(wanted), b = letters(heard), n = 40;
  // Extra words at the start or missing words at the end are only a small part of a long text, so both ends are compared on their own.
  return Math.min(dice(a, b), dice(a.slice(0, n), b.slice(0, n)) + 0.2, dice(a.slice(-n), b.slice(-n)) + 0.2);
};
