import type { ReadDeck } from "./types";

/** Reads a presentation file in the browser. Explains in plain words why a file cannot be used. */
export const readDeckFile = async (file: File, progress?: (done: number, total: number) => void): Promise<{ deck: ReadDeck; ext: "pptx" | "pdf" }> => {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "ppt") throw new Error("This is the old PowerPoint format. Open it in PowerPoint, save it as .pptx, then try again.");
  if (ext !== "pptx" && ext !== "pdf") throw new Error("Please choose a PowerPoint (.pptx) or PDF file.");
  if (file.size > 100 * 1024 * 1024) throw new Error("This file is larger than 100 MB.");
  const deck = ext === "pptx" ? await (await import("./readPptx")).readPptx(file) : await (await import("./readPdf")).readPdf(file, progress);
  return { deck, ext };
};
