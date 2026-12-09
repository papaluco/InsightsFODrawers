// NXT-78517 §10.1 Summary and Definition sections of the goal details drawer.
import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Pencil } from 'lucide-react';
import { Pill } from '../../../onboarding/components/ui/primitives';
import { btnSecondary, btnSm } from '../../../onboarding/components/ui/styles';
import { InfoTip } from '../../../performanceComparison/components/InfoTip';
import type { Goal } from '../../types';
import { formatGoalDate } from '../../ui/goalFormat';
import { CollapsiblePanel } from '../../../../components/Common/CollapsiblePanel';
import {
  getDataAsOfText,
  getDataStatusNote,
  getDefinitionAnswers,
  getMeasurementWindowText,
  getSummaryTiles,
  type DefinitionAnswer,
  type SummaryTile,
  type TileTone,
} from '../../ui/goalDetailsView';
import { getDefinitionSummary } from '../../ui/goalDrawerView';
import { CollapsedSummary } from './DetailsPart2Panels';

/** Same card look as CollapsiblePanel, for sections that don't collapse. */
export const SECTION_CLASS = 'bg-white rounded-xl border border-gray-200 shadow-sm p-4 sm:p-5';
export const SECTION_TITLE_CLASS = 'text-lg font-semibold text-gray-900';

const TONE_STYLE: Record<TileTone, { className: string; icon: typeof Info }> = {
  favorable: { className: 'text-insightsFavorable', icon: CheckCircle2 },
  unfavorable: { className: 'text-insightsUnfavorable', icon: AlertTriangle },
  neutral: { className: 'text-insightsNeutral', icon: Info },
};

const Tile: React.FC<{ tile: SummaryTile }> = ({ tile }) => {
  const tone = tile.tone ? TONE_STYLE[tile.tone] : null;
  const ToneIcon = tone?.icon;
  // The tone shows on the detail line when there is one, otherwise on the value; always with an icon.
  const valueTone = tone && !tile.detail ? tone.className : 'text-gray-900';
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-lg border border-gray-100 bg-gray-50/60 p-3">
      <span className="text-xs font-medium text-gray-500">{tile.label}</span>
      <span className={`flex items-start gap-1.5 text-base font-semibold leading-snug ${valueTone}`}>
        {ToneIcon && !tile.detail && <ToneIcon className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />}
        <span className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="break-words">{tile.value}</span>
          {tile.partial && <Pill tone="amber">Partial</Pill>}
        </span>
      </span>
      {tile.detail && (
        <span className={`flex items-start gap-1 text-xs ${tone ? `font-medium ${tone.className}` : 'text-gray-500'}`}>
          {ToneIcon && <ToneIcon className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          {tile.detail}
        </span>
      )}
    </div>
  );
};

export const DetailsSummary: React.FC<{ goal: Goal }> = ({ goal }) => {
  const tiles = getSummaryTiles(goal);
  const windowText = getMeasurementWindowText(goal);
  const asOf = getDataAsOfText(goal);
  const note = getDataStatusNote(goal);
  return (
    <section aria-label="Summary" className={SECTION_CLASS}>
      <h3 className={SECTION_TITLE_CLASS}>Summary</h3>
      <div className={`mt-4 grid grid-cols-2 gap-3 ${tiles.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
        {tiles.map(tile => (
          <Tile key={tile.label} tile={tile} />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
        {windowText && <span>{windowText}</span>}
        {asOf ? (
          <span className="inline-flex items-center gap-1.5">
            {asOf}
            {note && <InfoTip label="About data status" text={note} />}
          </span>
        ) : goal.state === 'draft' ? (
          <span>No results yet: this goal is a draft.</span>
        ) : goal.results.progress.variant === 'evaluating' ? (
          // Phase 9 review (BRD §6.1, §8.2): activated after its dates began or ended.
          <span className="text-sm text-gray-700">
            {goal.results.progress.ended
              ? 'This goal ended before it was activated. Results are being evaluated.'
              : `This goal started before it was activated. Results since ${formatGoalDate(goal.results.progress.since)} are being evaluated.`}
          </span>
        ) : null}
      </div>
    </section>
  );
};

/** A Definition answer; long site lists open inline with "Show sites" (Phase 6 review). */
const DefinitionAnswerText: React.FC<{ answer: DefinitionAnswer }> = ({ answer }) => {
  const [open, setOpen] = useState(false);
  if (answer.missing) return <dd className="italic text-gray-400">{answer.answer}</dd>;
  return (
    <dd className="text-gray-900">
      {answer.answer}
      {answer.expandable && (
        <>
          {' · '}
          <button
            type="button"
            onClick={() => setOpen(o => !o)}
            aria-expanded={open}
            className="rounded font-medium text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            {open ? 'Hide sites' : 'Show sites'}
          </button>
          {open && <span className="mt-1 block text-gray-700">{answer.expandable.join(', ')}</span>}
        </>
      )}
    </dd>
  );
};

interface DetailsDefinitionProps {
  goal: Goal;
  defaultExpanded: boolean;
  onEdit: (() => void) | null;
}

export const DetailsDefinition: React.FC<DetailsDefinitionProps> = ({ goal, defaultExpanded, onEdit }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  return (
    <CollapsiblePanel
      title="Definition"
      isExpanded={expanded}
      onToggle={() => setExpanded(e => !e)}
      titleAddon={!expanded ? <CollapsedSummary text={getDefinitionSummary(goal)} /> : undefined}
      actions={
        // Edit opens the guided setup (NXT-78516), only while the goal can be edited.
        onEdit ? (
          <button type="button" onClick={onEdit} className={`${btnSecondary} ${btnSm}`}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </button>
        ) : undefined
      }
    >
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-[minmax(0,15rem)_1fr]">
        {getDefinitionAnswers(goal).map(a => (
          <React.Fragment key={a.question}>
            <dt className="text-gray-500">{a.question}</dt>
            <DefinitionAnswerText answer={a} />
          </React.Fragment>
        ))}
      </dl>
    </CollapsiblePanel>
  );
};
