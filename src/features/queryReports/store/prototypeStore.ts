// Prototype bar state (plan section 6): who you're viewing as, which district, the PII viewer toggle, and the
// district's Queriosity switches (mirrored from Settings → System Settings → Queriosity, PO answer 9).
// Persona choice persists in the browser; the switches live in Supabase (qr_app.queriosity_settings).

import { useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { viewerFor, type Viewer } from '../access/access';
import { DEMO_DISTRICTS, findPersona, type PersonaId } from '../access/personas';
import {
  getQueriositySettings,
  setQueriositySettings,
  type QueriositySettings,
} from '../service/queryReportsService';

export type QueriosityKey = 'show_queriosity' | 'chart_view' | 'pivot_view';

interface State {
  personaId: PersonaId;
  regionId: number;
  piiViewer: boolean;
  /** Loaded from Supabase; null until loaded. */
  queriosity: Record<number, QueriositySettings> | null;
  queriosityError: string | null;
}

interface Actions {
  setPersona: (id: PersonaId) => void;
  setRegion: (regionId: number) => void;
  setPiiViewer: (on: boolean) => void;
  loadQueriosity: () => Promise<void>;
  toggleQueriosity: (key: QueriosityKey, userId: number) => Promise<void>;
}

const OFF = (regionId: number): QueriositySettings => ({
  region_id: regionId, show_queriosity: false, chart_view: false, pivot_view: false, updated_by: null, updated_on: null,
});

export const usePrototypeStore = create<State & Actions>()(
  persist(
    (set, get) => ({
      personaId: 'district-editor',
      regionId: DEMO_DISTRICTS[0].regionId,
      piiViewer: findPersona('district-editor').piiViewerDefault,
      queriosity: null,
      queriosityError: null,

      setPersona: (id) => set({ personaId: id, piiViewer: findPersona(id).piiViewerDefault }),
      setRegion: (regionId) => set({ regionId }),
      setPiiViewer: (on) => set({ piiViewer: on }),

      loadQueriosity: async () => {
        try {
          const rows = await getQueriositySettings();
          set({ queriosity: Object.fromEntries(rows.map((r) => [r.region_id, r])), queriosityError: null });
        } catch (err) {
          set({ queriosityError: (err as Error).message });
        }
      },

      toggleQueriosity: async (key, userId) => {
        const { regionId, queriosity } = get();
        const current = queriosity?.[regionId] ?? OFF(regionId);
        const next = { ...current, [key]: !current[key] };
        set({ queriosity: { ...(queriosity ?? {}), [regionId]: next } }); // optimistic
        try {
          const saved = await setQueriositySettings(regionId, next, userId);
          set((s) => ({ queriosity: { ...(s.queriosity ?? {}), [regionId]: saved }, queriosityError: null }));
        } catch (err) {
          set((s) => ({ queriosity: { ...(s.queriosity ?? {}), [regionId]: current }, queriosityError: (err as Error).message }));
        }
      },
    }),
    {
      name: 'qr-prototype',
      version: 1,
      partialize: (s) => ({ personaId: s.personaId, regionId: s.regionId, piiViewer: s.piiViewer }),
    },
  ),
);

/** The current viewer (persona + district + PII viewer) for access checks. */
export function useViewer(): Viewer {
  const personaId = usePrototypeStore((s) => s.personaId);
  const regionId = usePrototypeStore((s) => s.regionId);
  const piiViewer = usePrototypeStore((s) => s.piiViewer);
  return useMemo(() => viewerFor(personaId, regionId, piiViewer), [personaId, regionId, piiViewer]);
}

/** The current district's Queriosity switches (all off until loaded, decision 97: off by default). */
export function useQueriositySettings(): QueriositySettings {
  const regionId = usePrototypeStore((s) => s.regionId);
  const settings = usePrototypeStore((s) => s.queriosity?.[regionId]);
  return settings ?? OFF(regionId);
}
