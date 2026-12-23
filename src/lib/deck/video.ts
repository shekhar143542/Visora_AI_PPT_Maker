/** Only known players are embedded. Any other address is refused. */
export const videoInfo = (raw: string): { embed: string; watch: string; poster?: string } | null => {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  const clean = (id?: string | null) => (id && /^[\w-]{5,40}$/.test(id) ? id : null);
  if (host === "youtube.com" || host === "youtu.be" || host === "youtube-nocookie.com") {
    const id = clean(host === "youtu.be" ? u.pathname.split("/")[1] : u.searchParams.get("v") ?? u.pathname.match(/\/(?:embed|shorts|live)\/([^/]+)/)?.[1]);
    return id ? { embed: `https://www.youtube-nocookie.com/embed/${id}`, watch: `https://www.youtube.com/watch?v=${id}`, poster: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` } : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = u.pathname.match(/\/(?:video\/)?(\d{5,})/)?.[1];
    return id ? { embed: `https://player.vimeo.com/video/${id}`, watch: `https://vimeo.com/${id}` } : null;
  }
  if (host === "loom.com") {
    const id = clean(u.pathname.match(/\/(?:share|embed)\/([^/]+)/)?.[1]);
    return id ? { embed: `https://www.loom.com/embed/${id}`, watch: `https://www.loom.com/share/${id}` } : null;
  }
  return null;
};

/** Links may only open web pages, mail or phone, or jump to a slide. */
export const cleanLink = (raw: string): string | null => {
  const s = raw.trim();
  if (/^(https?:\/\/|mailto:|tel:)\S+$/i.test(s)) return s;
  if (/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(s)) return `mailto:${s}`;
  return /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(s) ? `https://${s}` : null;
};
