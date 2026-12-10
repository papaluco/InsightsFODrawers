/**
 * Details drawer structure and part-2 sections (NXT-78517, BRD §8.3, §10, §11): section order and defaults,
 * one-line summaries for collapsed sections, the Original vs Current diff, and the History list.
 * Pure functions over precomputed goal data.
 */

import type { Goal, HistoryEntry } from '../types';
import { perIntervalSuffix } from './goalCardView';
import { formatTargetSummary, getSiteTargets, statementTargetValue } from './goalTargets';
import { cadenceNoun, formatGoalDate, formatGoalDateRange, formatGoalTarget, formatGoalRange } from './goalFormat';
import { getDefinitionAnswers } from './goalDetailsView';
import { getGoalKpiSubject } from './goalStatement';

// ─── Sections ─────────────────────────────────────────────────────────────────

export type DrawerSectionId =
  | 'summary'
  | 'observations'
  | 'trend'
  | 'sitesBreakdown'
  | 'intervals'
  | 'definition'
  | 'originalVsCurrent'
  | 'history';

export interface DrawerSection {
  id: DrawerSectionId;
  title: string;
  collapsible: boolean;
  defaultExpanded: boolean;
}

/**
 * The drawer's sections, in order (Phase 6 review): Summary, Observations, Trend, Sites breakdown, Interval results,
 * Definition, Original vs Current, History. Results sections open by default; Definition, Original vs Current and
 * History start collapsed (Drafts have no results, so their Definition starts open).
 */
export function getDrawerSections(goal: Goal): DrawerSection[] {
  const isDraft = goal.state === 'draft';
  const sections: DrawerSection[] = [{ id: 'summary', title: 'Summary', collapsible: false, defaultExpanded: true }];
  if (!isDraft) {
    sections.push({ id: 'observations', title: 'Observations', collapsible: true, defaultExpanded: true });
    sections.push({ id: 'trend', title: 'Trend', collapsible: true, defaultExpanded: true });
  }
  if (goal.definition.sites.siteIds.length > 1) sections.push({ id: 'sitesBreakdown', title: 'Sites breakdown', collapsible: true, defaultExpanded: true });
  const hasIntervals = goal.results.intervals !== null || goal.results.siteSeries !== null;
  if (!isDraft && hasIntervals && goal.definition.pattern?.kind === 'recurring') sections.push({ id: 'intervals', title: 'Interval results', collapsible: true, defaultExpanded: true });
  sections.push({ id: 'definition', title: 'Definition', collapsible: true, defaultExpanded: isDraft });
  if (goal.isRevised && goal.originalDefinition) sections.push({ id: 'originalVsCurrent', title: 'Original vs Current', collapsible: true, defaultExpanded: false });
  sections.push({ id: 'history', title: 'History', collapsible: true, defaultExpanded: false });
  return sections;
}

// ─── Collapsed-section summaries ──────────────────────────────────────────────

/** "Lunch participation · at least 60% · 80% of months". */
export function getDefinitionSummary(goal: Goal): string {
  const { target, pattern, measure } = goal.definition;
  const parts = [getGoalKpiSubject(goal.definition.kpi)];
  if (target) {
    if (target.kind === 'range' && target.min !== null && target.max !== null) parts.push(`within ${formatGoalRange(target.min, target.max, measure.unit)}`);
    else if (target.kind !== 'range' && getSiteTargets(goal.definition)) {
      // Per-site targets: "at least 58–62% by site" (Phase 10 review).
      const v = statementTargetValue(goal.definition);
      if (v) parts.push(`${target.kind === 'atLeast' ? 'at least' : 'at most'} ${v}`);
    } else if (target.kind !== 'range' && target.value !== null) {
      parts.push(`${target.kind === 'atLeast' ? 'at least' : 'at most'} ${formatGoalTarget(target.value, measure.unit)}${perIntervalSuffix(goal)}`);
    }
  }
  if (pattern?.kind === 'recurring') {
    const noun = cadenceNoun(pattern.cadence);
    parts.push(pattern.successRequirement.kind === 'everyInterval' ? `every ${noun}` : `${pattern.successRequirement.percent}% of ${noun}s`);
  } else if (pattern?.kind === 'final') {
    parts.push(pattern.timing.kind === 'window' ? `during ${formatGoalDateRange(pattern.timing.start, pattern.timing.end)}` : `on ${formatGoalDate(pattern.timing.date)}`);
  }
  return parts.join(' · ');
}

function latestRevision(goal: Goal): HistoryEntry | undefined {
  return goal.results.history.find(h => h.action === 'Revised');
}

const monthDay = (at: string) => formatGoalDate(at.slice(0, 10)).replace(/, \d{4}$/, '');

/** "Target lowered from ≥ 30% to ≥ 29.5% on Dec 1". */
export function getRevisionSummary(goal: Goal): string | null {
  if (!goal.isRevised || !goal.originalDefinition) return null;
  const revised = latestRevision(goal);
  const on = revised ? ` on ${monthDay(revised.at)}` : '';
  const before = goal.originalDefinition.target;
  const after = goal.definition.target;
  const beforeText = formatTargetSummary(goal.originalDefinition);
  const afterText = formatTargetSummary(goal.definition);
  if (before && after && beforeText !== afterText) {
    const comparable = before.kind === after.kind && before.kind !== 'range' && after.kind !== 'range' && before.value !== null && after.value !== null;
    const verb = comparable ? ((after as { value: number }).value < (before as { value: number }).value ? 'lowered' : 'raised') : 'changed';
    return `Target ${verb} from ${beforeText} to ${afterText}${on}`;
  }
  return `Revised${on}`;
}

/** "Revised Dec 1, 2026 by Dana Whitfield. Results use the revised definition, including completed intervals." */
export function getRevisionHeader(goal: Goal): string | null {
  const revised = latestRevision(goal);
  if (!goal.isRevised || !revised) return null;
  return `Revised ${formatGoalDate(revised.at.slice(0, 10))} by ${revised.actor}. Results use the revised definition, including completed intervals.`;
}

/** "6 entries · last updated Dec 1, 2026". */
export function getHistorySummary(goal: Goal): string {
  const n = goal.results.history.length;
  const latest = goal.results.history[0];
  return `${n} ${n === 1 ? 'entry' : 'entries'}${latest ? ` · last updated ${formatGoalDate(latest.at.slice(0, 10))}` : ''}`;
}

// ─── Original vs Current (§8.3) ───────────────────────────────────────────────

/** Short field names for the diff table, keyed by the Definition question. */
const FIELD_NAMES: Record<string, string> = {
  'What are you measuring?': 'Measure',
  'Which sites?': 'Sites',
  'How should the sites be measured?': 'Scope',
  'When does the goal run?': 'Dates',
  'How is success measured?': 'Measurement',
  "What's the target?": 'Target',
  'How often must it be met?': 'Success requirement',
  "What's the starting point?": 'Baseline',
  'Why is this goal important?': 'Purpose',
};

export interface DefinitionChange {
  field: string;
  original: string;
  current: string;
}

/** Only the definition answers that changed between the original and the current definition. */
export function getDefinitionDiff(goal: Goal): DefinitionChange[] {
  if (!goal.originalDefinition) return [];
  const original = getDefinitionAnswers({ ...goal, definition: goal.originalDefinition });
  const current = getDefinitionAnswers(goal);
  return current
    .map(c => ({ c, o: original.find(x => x.question === c.question) }))
    .filter(({ c, o }) => !o || o.answer !== c.answer)
    .map(({ c, o }) => ({ field: FIELD_NAMES[c.question] ?? c.question, original: o?.answer ?? 'Not set', current: c.answer }));
}

// ─── History (§11) ────────────────────────────────────────────────────────────

/** Entries shown before "Show all N". */
export const HISTORY_VISIBLE_COUNT = 5;

export interface HistoryItem {
  key: string;
  action: HistoryEntry['action'];
  /** "Evaluation completed — Unable to Evaluate" for System outcome entries; otherwise the action. */
  label: string;
  actor: string;
  /** "Dec 1, 2026, 4:40 PM". */
  when: string;
  changes: HistoryEntry['changes'];
  note: string | null;
  relatedGoalId: string | null;
}

function formatWhen(at: string): string {
  const [date, time] = at.split('T');
  const [h, m] = time.split(':').map(Number);
  return `${formatGoalDate(date)}, ${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** History newest first (the order the data keeps); the first 5 unless showAll. */
export function getHistoryItems(goal: Goal, showAll = false): HistoryItem[] {
  const sorted = [...goal.results.history].sort((a, b) => b.at.localeCompare(a.at));
  const items = sorted.map((h, i): HistoryItem => {
    const status = h.changes.find(c => c.field === 'Status');
    return {
      key: `${h.at}-${i}`,
      action: h.action,
      label: h.action === 'Outcome updated' && status ? `Evaluation completed — ${status.to}` : h.action,
      actor: h.actor,
      when: formatWhen(h.at),
      // The outcome is already in the label.
      changes: h.action === 'Outcome updated' ? h.changes.filter(c => c.field !== 'Status') : h.changes,
      note: h.note,
      relatedGoalId: h.relatedGoalId,
    };
  });
  return showAll ? items : items.slice(0, HISTORY_VISIBLE_COUNT);
}
