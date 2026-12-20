// Prototype bar (plan section 6): persona switcher, district switcher, PII viewer, and the district's Queriosity
// switches. Shown on Query Reports, Queriosity and SC Admin pages. Demo control only, not product UI.
//
// The Queriosity switches mirror Settings → System Settings → Queriosity (PO answer 9) and write the same
// qr_app.queriosity_settings row. In the product only CyberSoft roles change them; here they are a demo
// convenience for any persona (the change is logged with the persona's user id).

import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useToast } from '../../../components/Common/toastContext';
import { ConfirmDialog } from '../../onboarding/components/ui/primitives';
import { resetDemo } from '../service/queryReportsService';
import { currentUser, isCyberSoft } from '../access/access';
import { DEMO_DISTRICTS, PERSONAS, type PersonaId } from '../access/personas';
import { PrototypeInbox, RunDueSchedulesButton } from './PrototypeInbox';
import { usePrototypeStore, useQueriositySettings, useViewer, type QueriosityKey } from '../store/prototypeStore';

const SWITCHES: Array<{ key: QueriosityKey; label: string }> = [
  { key: 'show_queriosity', label: 'Show Queriosity' },
  { key: 'chart_view', label: 'Chart view' },
  { key: 'pivot_view', label: 'Pivot view' },
];

const selectCls =
  'rounded-md border border-amber-300 bg-white px-2 py-1 text-sm text-gray-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20';

export function PrototypeBar({ compact = false }: { compact?: boolean }) {
  const { showToast } = useToast();
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const viewer = useViewer();
  const { personaId, regionId, piiViewer, queriosity, queriosityError, setPersona, setRegion, setPiiViewer, loadQueriosity, toggleQueriosity } =
    usePrototypeStore();
  const settings = useQueriositySettings();
  const user = currentUser(viewer);
  const districtName = DEMO_DISTRICTS.find((d) => d.regionId === regionId)?.name ?? '';

  useEffect(() => {
    if (!queriosity) void loadQueriosity();
  }, [queriosity, loadQueriosity]);

  const doReset = async () => {
    setResetting(true);
    setResetError(null);
    try {
      const counts = await resetDemo();
      await loadQueriosity();
      setConfirmReset(false);
      showToast(`Demo data reset: ${Number(counts.importRuns).toLocaleString()} import runs regenerated.`, 'success');
      window.dispatchEvent(new Event('qr-demo-reset'));
    } catch (err) {
      setResetError((err as Error).message);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Prototype controls"
      className={`flex flex-wrap items-center gap-x-5 gap-y-2 border border-amber-200 bg-amber-50 text-sm text-amber-950 ${
        compact ? 'px-4 py-1' : 'mb-4 rounded-lg px-4 py-2.5'
      }`}
    >
      <span className="font-bold">Prototype</span>

      <label className="flex items-center gap-2 font-semibold">
        Viewing as
        <select aria-label="Viewing as" className={selectCls} value={personaId} onChange={(e) => setPersona(e.target.value as PersonaId)}>
          {PERSONAS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <span className="font-normal text-amber-900">{user?.name}</span>
      </label>

      <label className="flex items-center gap-2 font-semibold" title={isCyberSoft(viewer) ? 'Global roles pick districts in the workspace; this district is used for the switches here.' : undefined}>
        District
        <select aria-label="District" className={selectCls} value={regionId} onChange={(e) => setRegion(Number(e.target.value))}>
          {DEMO_DISTRICTS.map((d) => (
            <option key={d.regionId} value={d.regionId}>
              {d.name}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" className="h-4 w-4 accent-primary" checked={piiViewer} onChange={(e) => setPiiViewer(e.target.checked)} />
        PII viewer
      </label>

      {!compact && (
      <fieldset className="flex flex-wrap items-center gap-3 border-l border-amber-300 pl-4">
        <legend className="sr-only">Queriosity settings for {districtName}</legend>
        <span className="font-semibold" aria-hidden>
          Queriosity
        </span>
        {SWITCHES.map((s) => {
          // Until the switches are read from the database the real state is unknown: show that, never a guessed "Off".
          const known = !!queriosity;
          const on = known && settings[s.key];
          return (
            <button
              key={s.key}
              type="button"
              role="switch"
              aria-checked={known ? on : undefined}
              aria-busy={!known}
              disabled={!known}
              onClick={() => void toggleQueriosity(s.key, user?.userId ?? 0)}
              className="flex items-center gap-1.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50"
            >
              <span className={`relative inline-block h-4 w-7 rounded-full border transition-colors ${!known ? 'border-gray-300 bg-gray-100' : on ? 'border-primary bg-primary' : 'border-gray-400 bg-gray-300'}`} aria-hidden>
                <span className={`absolute top-px h-3 w-3 rounded-full bg-white shadow transition-all ${on ? 'left-[13px]' : 'left-px'}`} />
              </span>
              <span>
                {s.label}: <span className="font-semibold">{!known ? '…' : on ? 'On' : 'Off'}</span>
              </span>
            </button>
          );
        })}
      </fieldset>
      )}
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <PrototypeInbox />
        {!compact && <RunDueSchedulesButton />}
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="flex items-center gap-1.5 rounded-md border border-amber-300 bg-white px-2.5 py-1 font-semibold hover:bg-amber-100"
        >
          <RotateCcw size={14} aria-hidden /> Reset demo data
        </button>
      </div>
      {confirmReset && (
        <ConfirmDialog
          title="Reset demo data?"
          confirmLabel="Reset"
          destructive
          busy={resetting}
          error={resetError}
          onConfirm={() => void doReset()}
          onClose={() => !resetting && setConfirmReset(false)}
        >
          <p>This wipes and regenerates all the fake data (districts, Sites, users, import runs) and puts the Queriosity switches back to their starting values.</p>
          <p>It can't be undone.</p>
        </ConfirmDialog>
      )}
      {queriosityError && <span className="text-red-700">Couldn't load or save the switches: {queriosityError}</span>}
    </div>
  );
}
