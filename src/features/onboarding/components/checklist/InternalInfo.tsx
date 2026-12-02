// Internal-only configuration notes for Customer Support (UI-08 "Internal instructions"). Never rendered for districts.
// An info icon at the end of the question opens the notes in a modal, so the checklist stays quiet.
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Info, X } from 'lucide-react';
import type { QuestionDef } from '../../domain/types';
import { ModePill, Pill } from '../ui/primitives';

const CONF_TONE = { high: 'green', medium: 'amber', low: 'red' } as const;

export function InternalInfo({ def }: { def: QuestionDef }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={`Internal instructions for ${def.id}`} title="Internal instructions" onClick={() => setOpen(true)} className="ml-1.5 inline-flex translate-y-0.5 text-gray-400 hover:text-primary">
        <Info size={15} />
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/20 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Internal instructions">
          <div className="absolute inset-0" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-lg rounded-xl bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Internal instructions</h2>
                <p className="mt-0.5 text-sm font-normal text-gray-600">{def.text}</p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-700"><X size={18} /></button>
            </div>
            <div className="mt-4 space-y-2 text-sm font-normal text-gray-700">
              <p className="flex items-center gap-2"><span className="font-semibold">Fulfillment:</span> <ModePill mode={def.mode} />{def.applyWhen ? <span className="text-gray-500">(only when Yes)</span> : null}</p>
              {def.system && <p><span className="font-semibold">Destination:</span> {def.system}</p>}
              {def.target && <p><span className="font-semibold">Code / field:</span> {def.target}</p>}
              {def.internalInstructions && <p><span className="font-semibold">Instructions:</span> {def.internalInstructions}</p>}
              <p><span className="font-semibold">What the prototype does:</span> {def.whatWeDid}</p>
              <p className="flex items-center gap-2"><span className="font-semibold">Mapping confidence:</span> <Pill tone={CONF_TONE[def.confidence]}>{def.confidence}</Pill> <span className="text-gray-500">(SME review pending)</span></p>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
