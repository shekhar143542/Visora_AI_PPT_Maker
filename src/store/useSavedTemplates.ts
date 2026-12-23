import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Favourite templates, remembered in this browser. */
export const useSavedTemplates = create<{ ids: string[]; toggle: (id: string) => void }>()(
  persist(
    (set) => ({ ids: [], toggle: (id) => set((s) => ({ ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [...s.ids, id] })) }),
    { name: "saved-templates", skipHydration: true }
  )
);
