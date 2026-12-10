// NXT-78517 §10.2 Sites breakdown (multi-site goals). Individual: per-site requirement status, sortable.
// Combined: each site's part in the group result; never per-site pass/fail.
import React, { useId, useState } from 'react';
import { CheckCircle2, MinusCircle, XCircle, type LucideIcon } from 'lucide-react';
import { CollapsiblePanel } from '../../../../components/Common/CollapsiblePanel';
import { SortIcon } from '../../../../components/Common/SortIcon';
import { inputCls } from '../../../onboarding/components/ui/styles';
import { InfoTip } from '../../../performanceComparison/components/InfoTip';
import { GoalsExportMenu } from './GoalsExportMenu';
import type { CombinedBreakdownPeriod, Goal, SiteAchievement } from '../../types';
import { cadenceNoun, formatGoalValue } from '../../ui/goalFormat';
import { formatTargetCondition } from '../../ui/goalCardView';
import { getSiteTarget } from '../../ui/goalTargets';
import {
  DEFAULT_INDIVIDUAL_SORT,
  formatContribution,
  formatSignedAmount,
  getContributionBarWidths,
  getIndividualTableRows,
  getStillNeededCell,
  isContributionFavorable,
  nextIndividualSort,
  SITE_STATUS_SHORT_LABELS,
  sortIndividualRows,
  type IndividualSort,
  type IndividualSortKey,
} from '../../ui/goalDetailsView';

// Compact cells (px-2.5) so six columns fit the 720px drawer without horizontal scrolling.
export const TH = 'px-2.5 py-2.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider align-bottom';
export const TD = 'px-2.5 py-2.5 align-top text-sm';

const CONTRIBUTION_NOTE =
  "Contribution accounts for each site's volume, so a small site with a low rate may contribute less than a large site slightly below target.";

const STATUS_STYLE: Record<SiteAchievement, { icon: LucideIcon; className: string }> = {
  meeting: { icon: CheckCircle2, className: 'text-insightsFavorable' },
  met: { icon: CheckCircle2, className: 'text-insightsFavorable' },
  belowStillAchievable: { icon: MinusCircle, className: 'text-insightsNeutral' },
  cannotMeet: { icon: XCircle, className: 'text-insightsUnfavorable' },
  notMet: { icon: XCircle, className: 'text-insightsUnfavorable' },
};

/** Sortable header in the app convention (SiteDriversDrawer, MPLHSchoolTable): one chevron, on the sorted column only. */
const SortHeader: React.FC<{ label: string; sortKey: IndividualSortKey; sort: IndividualSort; onSort: (key: IndividualSortKey) => void }> = ({
  label,
  sortKey,
  sort,
  onSort,
}) => {
  const active = sort.key === sortKey;
  return (
    <th className={`${TH} cursor-pointer hover:bg-gray-100`} aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className="flex items-end gap-1 rounded text-left uppercase tracking-wider outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        {label}
        <span className="shrink-0" aria-hidden="true">
          <SortIcon column={sortKey} config={sort} />
        </span>
      </button>
    </th>
  );
};

const IndividualTable: React.FC<{ goal: Goal }> = ({ goal }) => {
  const [sort, setSort] = useState<IndividualSort>(DEFAULT_INDIVIDUAL_SORT);
  const unit = goal.definition.measure.unit;
  const intervalNoun = goal.definition.pattern?.kind === 'recurring' ? cadenceNoun(goal.definition.pattern.cadence) : 'month';
  const noun = `${intervalNoun.charAt(0).toUpperCase()}${intervalNoun.slice(1)}s`;
  const rows = sortIndividualRows(getIndividualTableRows(goal), sort);
  const siteTargetText = (siteId: number) => {
    const t = getSiteTarget(goal.definition, siteId);
    return t ? formatTargetCondition(t, unit) : '—';
  };
  const onSort = (key: IndividualSortKey) => setSort(s => nextIndividualSort(s, key));
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <SortHeader label="Site" sortKey="site" sort={sort} onSort={onSort} />
            <SortHeader label="Baseline" sortKey="baseline" sort={sort} onSort={onSort} />
            {/* Each site's own target (Phase 10 review): individual goals can set a target per site. */}
            <th className={TH}>Target</th>
            <SortHeader label="Latest" sortKey="latest" sort={sort} onSort={onSort} />
            <SortHeader label={`${noun} met`} sortKey="met" sort={sort} onSort={onSort} />
            <SortHeader label="Still needed" sortKey="stillNeeded" sort={sort} onSort={onSort} />
            <SortHeader label="Status" sortKey="status" sort={sort} onSort={onSort} />
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map(row => {
            const { icon: Icon, className } = STATUS_STYLE[row.achievement];
            return (
              <tr key={row.siteId}>
                <td className={`${TD} font-medium text-gray-900`}>{row.siteName}</td>
                <td className={`${TD} text-gray-700`}>{row.baseline === null ? '—' : formatGoalValue(row.baseline, unit)}</td>
                <td className={`${TD} whitespace-nowrap text-gray-700`}>{siteTargetText(row.siteId)}</td>
                <td className={`${TD} text-gray-700`}>
                  {row.latest ? (
                    <>
                      {formatGoalValue(row.latest.actual, unit)}
                      <span className="block text-xs text-gray-400">{row.latest.label}</span>
                    </>
                  ) : (
                    '—'
                  )}
                </td>
                <td className={`${TD} text-gray-700`}>
                  {row.metCount} of {row.evaluatedCount}
                </td>
                <td className={`${TD} text-gray-700`}>
                  {(() => {
                    // "Can't reach" when the site can no longer meet it, with the numbers on hover (Phase 6 review).
                    const cell = getStillNeededCell(row, intervalNoun);
                    return cell.title ? (
                      <span title={cell.title} aria-label={`Can't reach: ${cell.title}`} className="cursor-help font-medium text-insightsUnfavorable underline decoration-dotted underline-offset-2">
                        {cell.text}
                      </span>
                    ) : (
                      cell.text
                    );
                  })()}
                </td>
                <td className={TD}>
                  <span className={`inline-flex items-start gap-1.5 font-medium ${className}`}>
                    <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    {SITE_STATUS_SHORT_LABELS[row.achievement]}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

/** Diverging bar: left of center pulls the group result down, right pulls it up. Colored by whether that helps the target. */
const ContributionBar: React.FC<{ value: number; widthPercent: number; favorable: boolean }> = ({ value, widthPercent, favorable }) => (
  <span className="relative block h-2 w-24 shrink-0 rounded-full bg-gray-100" aria-hidden="true">
    <span className="absolute inset-y-[-2px] left-1/2 w-px bg-gray-400" />
    <span
      className={`absolute inset-y-0 rounded-full ${favorable ? 'bg-insightsFavorable' : 'bg-insightsUnfavorable'}`}
      style={value < 0 ? { right: '50%', width: `${widthPercent / 2}%` } : { left: '50%', width: `${widthPercent / 2}%` }}
    />
  </span>
);

const CombinedTable: React.FC<{ goal: Goal; period: CombinedBreakdownPeriod; volumeLabel: string }> = ({ goal, period, volumeLabel }) => {
  const unit = goal.definition.measure.unit;
  const isTotals = period.rows.every(r => r.contributionToGap === null);
  const widths = getContributionBarWidths(period.rows);
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className={TH}>Site</th>
            <th className={TH} title={volumeLabel}>
              {isTotals ? 'Share of total' : 'Share of volume'}
            </th>
            <th className={TH}>{isTotals ? goal.definition.measure.label : 'Actual'}</th>
            {!isTotals && <th className={TH}>vs target</th>}
            {!isTotals && <th className={TH}>Contribution to group result</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {period.rows.map(row => (
            <tr key={row.siteId}>
              <td className={`${TD} font-medium text-gray-900`}>{row.siteName}</td>
              <td className={`${TD} text-gray-700`}>{row.shareOfGroupPercent.toFixed(1)}%</td>
              <td className={`${TD} text-gray-700`}>{row.actual === null ? '—' : formatGoalValue(row.actual, unit)}</td>
              {!isTotals && <td className={`${TD} text-gray-700`}>{row.differenceFromTarget === null ? '—' : formatSignedAmount(row.differenceFromTarget, unit)}</td>}
              {!isTotals && row.contributionToGap !== null && (
                <td className={TD}>
                  <span className="flex items-center gap-2">
                    <ContributionBar
                      value={row.contributionToGap}
                      widthPercent={widths.get(row.siteId) ?? 0}
                      favorable={isContributionFavorable(row.contributionToGap, goal.definition.target)}
                    />
                    <span className="whitespace-nowrap text-sm text-gray-700">{formatContribution(row.contributionToGap, unit)}</span>
                  </span>
                </td>
              )}
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t border-gray-200 bg-gray-50/60">
          <tr>
            <td className={`${TD} font-semibold text-gray-900`}>All selected sites</td>
            <td className={`${TD} text-gray-700`}>100%</td>
            <td className={`${TD} font-semibold text-gray-900`}>{formatGoalValue(period.groupActual, unit)}</td>
            {!isTotals && <td className={`${TD} font-semibold text-gray-900`}>{formatSignedAmount(period.groupActual - period.target, unit)}</td>}
            {!isTotals && <td className={TD} />}
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

const CombinedBreakdown: React.FC<{ goal: Goal; volumeLabel: string; periods: CombinedBreakdownPeriod[]; defaultPeriodId: string }> = ({
  goal,
  volumeLabel,
  periods,
  defaultPeriodId,
}) => {
  const [periodId, setPeriodId] = useState(defaultPeriodId);
  const selectId = useId();
  const period = periods.find(p => p.id === periodId) ?? periods[0];
  return (
    <div className="flex flex-col gap-3">
      {periods.length > 1 ? (
        <div className="flex items-center gap-2">
          <label htmlFor={selectId} className="text-sm text-gray-600">
            Period
          </label>
          <select id={selectId} value={period.id} onChange={e => setPeriodId(e.target.value)} className={`${inputCls} !w-auto !py-1.5`}>
            {periods.map(p => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <p className="text-sm text-gray-600">{period.label}</p>
      )}
      <CombinedTable goal={goal} period={period} volumeLabel={volumeLabel} />
    </div>
  );
};

export const SitesBreakdownPanel: React.FC<{ goal: Goal; defaultExpanded: boolean }> = ({ goal, defaultExpanded }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const b = goal.results.siteBreakdown;
  if (!b || goal.definition.sites.siteIds.length < 2) return null;
  return (
    <CollapsiblePanel
      title="Sites breakdown"
      isExpanded={expanded}
      onToggle={() => setExpanded(e => !e)}
      titleAddon={b.kind === 'combined' ? <InfoTip label="About contribution" text={CONTRIBUTION_NOTE} /> : undefined}
      actions={b.kind === 'notYetAvailable' ? undefined : <GoalsExportMenu subject="Sites breakdown" />}
    >
      {b.kind === 'individual' && <IndividualTable goal={goal} />}
      {b.kind === 'combined' && <CombinedBreakdown goal={goal} volumeLabel={b.volumeLabel} periods={b.periods} defaultPeriodId={b.defaultPeriodId} />}
      {b.kind === 'notYetAvailable' && <p className="text-sm text-gray-500">{b.reason}</p>}
    </CollapsiblePanel>
  );
};
