"use client";

import React from "react";
import type { TableElement } from "@/lib/deck/types";
import type { Palette } from "@/lib/deck/palette";
import { useDeckStore } from "@/store/useDeckStore";

export const TableEditor: React.FC<{ el: TableElement; palette: Palette }> = ({ el, palette }) => {
  const patch = useDeckStore((s) => s.patchElements);
  const setCell = (r: number, c: number, v: string) =>
    patch([el.id], { cells: el.cells.map((row, i) => (i === r ? row.map((x, k) => (k === c ? v : x)) : row)) }, `cell:${el.id}`);
  return (
    <div
      className="absolute inset-0 grid"
      style={{ gridTemplateRows: `repeat(${el.cells.length}, 1fr)`, gridTemplateColumns: `repeat(${el.cells[0].length}, 1fr)` }}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Escape") useDeckStore.getState().setEditing(null);
        e.stopPropagation();
      }}
    >
      {el.cells.map((row, r) => row.map((cell, c) => {
        const head = el.header && r === 0;
        return (
          <textarea
            key={`${r}-${c}`}
            autoFocus={r === 0 && c === 0}
            aria-label={`Row ${r + 1}, column ${c + 1}`}
            value={cell}
            onChange={(e) => setCell(r, c, e.target.value)}
            className="resize-none px-3.5 py-2 outline-none focus:shadow-[inset_0_0_0_3px_#3b82f6]"
            style={{
              fontSize: el.size, lineHeight: 1.25, fontWeight: head ? 700 : 400,
              color: head ? palette.onAccent : palette.text, background: head ? palette.accent : palette.surface,
              border: `1px solid ${palette.border}`,
            }}
          />
        );
      }))}
    </div>
  );
};
