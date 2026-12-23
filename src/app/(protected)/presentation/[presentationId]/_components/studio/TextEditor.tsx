"use client";

import React, { useEffect, useLayoutEffect, useRef } from "react";
import type { ShapeElement, TextElement } from "@/lib/deck/types";
import type { Palette } from "@/lib/deck/palette";
import { textCss, valignCss } from "@/components/deck/ElementView";
import { useDeckStore } from "@/store/useDeckStore";
import { htmlToParas, parasToHtml, trackEditor } from "./richText";

/** Edits the text of one element directly on the slide. */
export const TextEditor: React.FC<{ el: TextElement | ShapeElement; palette: Palette }> = ({ el, palette }) => {
  const ref = useRef<HTMLDivElement>(null);
  const patch = useDeckStore((s) => s.patchElements);

  // The browser owns the content while editing, so write it only once.
  useLayoutEffect(() => {
    const node = ref.current!;
    node.innerHTML = parasToHtml(el.paras, palette);
    node.focus();
    const range = document.createRange();
    range.selectNodeContents(node);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => trackEditor(ref.current!), []);

  const commit = () => {
    const node = ref.current!;
    const paras = htmlToParas(node, palette);
    const needed = Math.ceil(node.offsetHeight) + (el.type === "shape" ? 32 : 0);
    // Grow with the text, as PowerPoint does. Never shrink what the user sized.
    patch([el.id], (e) => ({ paras, ...(needed > e.h && { h: needed }) }), `text:${el.id}`);
  };
  const list = el.list && el.list !== "none" ? `deck-list-${el.list}` : "";

  return (
    <div style={{ position: "absolute", inset: 0, padding: el.type === "shape" ? Math.min(16, el.w * 0.06) : 0, ...valignCss(el.valign) }}>
      <div
        ref={ref}
        role="textbox"
        aria-multiline
        aria-label="Edit text"
        contentEditable
        suppressContentEditableWarning
        spellCheck
        className={`deck-editing ${list}`}
        style={{ ...textCss(el, palette), outline: "none", minHeight: "1em", cursor: "text", ["--deck-marker" as string]: palette.accent }}
        onInput={commit}
        onPointerDown={(e) => e.stopPropagation()}
        onPaste={(e) => {
          e.preventDefault();
          e.stopPropagation();
          document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            useDeckStore.getState().setEditing(null);
          }
          e.stopPropagation();
        }}
      />
    </div>
  );
};
