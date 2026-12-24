import { currentUser } from "@clerk/nextjs/server";
import { client } from "@/lib/prisma";
import { aiErrorMessage, createImage, MAX_IMAGES, streamSlides } from "@/lib/deck/ai";
import { buildSlide } from "@/lib/deck/layouts";
import type { SlideSpec } from "@/lib/deck/spec";
import { completeSpec, picturesOf } from "@/lib/live/draft";
import { readSlides } from "@/lib/live/partial";
import type { LiveEvent } from "@/lib/live/protocol";
import { PAUSED, remember, rightsFor } from "@/lib/access";
import { LIMIT_MESSAGE } from "@/lib/plan";
import { giveBack, take } from "@/lib/usage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Writing takes seconds, pictures can take a minute or two. */
export const maxDuration = 300;

const refuse = (status: number, message: string) => Response.json({ message }, { status });

/** Makes a presentation from its outline and reports every step while it happens. */
export async function POST(request: Request) {
  const user = await currentUser();
  const account = user && (await client.user.findUnique({ where: { clerkId: user.id } }));
  if (!account) return refuse(401, "Please sign in again.");
  const { projectId } = (await request.json().catch(() => ({}))) as { projectId?: unknown };
  const project = typeof projectId === "string" ? await client.project.findFirst({ where: { id: projectId, userId: account.id, isDeleted: false } }) : null;
  if (!project) return refuse(404, "This presentation was not found.");
  const outlines = project.outlines.slice(0, 30);
  if (!outlines.length) return refuse(400, "This presentation has no outline yet.");
  // Never write over slides that already exist.
  if (Array.isArray(project.slides) && project.slides.length) return refuse(409, "This presentation already has slides.");
  const rights = await rightsFor(account);
  if (rights.paused) return refuse(403, PAUSED);
  const most = rights.limits.slides ?? 30, mostPictures = rights.limits.pictures ?? MAX_IMAGES;
  if (outlines.length > most) return refuse(403, `Your plan makes up to ${most} slides at a time. Please use a shorter outline.`);
  if (!(await take(account, "generations"))) return refuse(403, LIMIT_MESSAGE.generations);
  await remember(account.id, "deck");

  const stop = new AbortController();
  const encoder = new TextEncoder();

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: LiveEvent) => {
        if (stop.signal.aborted) return;
        try { controller.enqueue(encoder.encode(JSON.stringify(e) + "\n")); } catch { stop.abort(); }
      };
      const specs: SlideSpec[] = [];
      const ids = outlines.map(() => crypto.randomUUID());
      const pictures: Promise<void>[] = [];
      // The AI sometimes asks for one or two more than it was told.
      let budget = mostPictures < MAX_IMAGES ? mostPictures : MAX_IMAGES + 2;
      const deck = () => JSON.parse(JSON.stringify(specs.map((s, i) => ({ ...buildSlide(s, i), id: ids[i] }))));

      // One save at a time, always with the newest state. Nothing is saved after the user has left.
      let saving = Promise.resolve();
      const save = () => {
        saving = saving.then(async () => {
          if (!stop.signal.aborted) await client.project.updateMany({ where: { id: project.id, userId: account.id }, data: { slides: deck() } });
        }).catch((e) => console.error("Saving a live slide failed", e));
        return saving;
      };
      const finish = (raw: unknown) => {
        const slide = specs.length;
        const spec = completeSpec(raw, outlines[slide]);
        specs.push(spec);
        picturesOf(spec).forEach(({ item, prompt, portrait }) => {
          if (budget-- <= 0) { send({ t: "image", slide, item, src: null }); return; }
          pictures.push(createImage(prompt, portrait, stop.signal).then(
            (src) => {
              if (item === undefined) spec.image = src; else spec.items![item].image = src;
              send({ t: "image", slide, item, src });
            },
            (e) => {
              if (!stop.signal.aborted) console.error("Slide image failed:", e instanceof Error ? e.message : e);
              send({ t: "image", slide, item, src: null });
            }
          ));
        });
        save();
      };

      try {
        let text = "";
        for await (const d of streamSlides(project.title, outlines, stop.signal, Math.min(mostPictures, MAX_IMAGES))) {
          text += d;
          send({ t: "text", d });
          // A slide can only have ended where an object closes.
          if (!d.includes("}")) continue;
          readSlides(text).slice(specs.length, outlines.length).forEach(({ raw, done }) => { if (done) finish(raw); });
        }
        if (!specs.length) throw new Error("The AI did not return any slides.");
        // One slide per outline item, even when the AI stopped early.
        while (specs.length < outlines.length) finish({ layout: "text", title: outlines[specs.length], body: "" });
        send({ t: "written" });
        await Promise.all(pictures);
        await save();
        send({ t: "done", slides: deck() });
      } catch (e) {
        // Nothing was made, so it does not count, also when the connection was lost.
        if (!specs.length) await giveBack(account, "generations");
        if (!stop.signal.aborted) {
          console.error("🔴 Live generation failed", e);
          send({ t: "error", message: aiErrorMessage(e) });
          stop.abort();
        }
      } finally {
        try { controller.close(); } catch { /* The browser has already left. */ }
      }
    },
    cancel() { stop.abort(); },
  });
  request.signal.addEventListener("abort", () => stop.abort());

  // no-transform stops proxies from holding text back to compress it.
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" } });
}
