/**
 * Target wording, including per-site targets on individual goals (NXT-78516, Phase 10 review: "each site measured on
 * its own gets its own target"). Pure formatting of the saved definition; nothing is evaluated here.
 *
 *  - one target:            "≥ 60%"                · "At least 60%"
 *  - per site, all equal:   "≥ 60%"                · "At least 60% at every site"
 *  - per site, different:   "≥ 58–62% by site"     · "At least 58–62%, by site"
 */

import { getSiteById } from '../../../data/siteRegistry';
import type { GoalDefinition, MeasureUnit, SiteTarget, TargetCondition } from '../types';
import { formatGoalRange, formatGoalTarget } from './goalFormat';

type Def = Pick<GoalDefinition, 'target' | 'measure' | 'scope'> & { siteTargets?: SiteTarget[] | null };

/** Per-site targets, only on individual goals that have them. */
export function getSiteTargets(d: Def): SiteTarget[] | null {
  return d.scope === 'individual' && d.siteTargets && d.siteTargets.length > 0 ? d.siteTargets : null;
}

/** The target that applies to one site: its own on a per-site goal, otherwise the goal's. */
export function getSiteTarget(d: Def, siteId: number): TargetCondition | null {
  return getSiteTargets(d)?.find(s => s.siteId === siteId)?.target ?? d.target;
}

const isComplete = (t: TargetCondition) => (t.kind === 'range' ? t.min !== null && t.max !== null : t.value !== null);

/** Every per-site target entered, and all of them the same (so the goal reads like one target). */
function allSame(list: SiteTarget[]): boolean {
  const key = (t: TargetCondition) => (t.kind === 'range' ? `${t.min}-${t.max}` : `${t.value}`);
  return list.every(s => isComplete(s.target) && key(s.target) === key(list[0].target));
}

/** True when the goal's targets are all entered (one target, or every site's). */
export function hasCompleteTarget(d: Def): boolean {
  const sites = getSiteTargets(d);
  if (sites) return sites.every(s => isComplete(s.target));
  return !!d.target && isComplete(d.target);
}

/** The lowest and highest per-site values (single-value conditions), or the widest band (ranges). */
function spread(list: SiteTarget[]): { lo: number; hi: number } | null {
  const nums = list.flatMap(s => (s.target.kind === 'range' ? [s.target.min, s.target.max] : [s.target.value])).filter((v): v is number => v !== null);
  return nums.length ? { lo: Math.min(...nums), hi: Math.max(...nums) } : null;
}

function symbol(t: TargetCondition): string {
  return t.kind === 'atLeast' ? '≥ ' : t.kind === 'atMost' ? '≤ ' : '';
}

function one(t: TargetCondition, unit: MeasureUnit): string {
  if (t.kind === 'range') return t.min === null || t.max === null ? '—' : formatGoalRange(t.min, t.max, unit);
  return t.value === null ? '—' : formatGoalTarget(t.value, unit);
}

/** Compact target for cards, tiles and tables: "≥ 60%", "≥ 58–62% by site", "9–14 days by site". */
export function formatTargetSummary(d: Def, perInterval = ''): string {
  const sites = getSiteTargets(d);
  const unit = d.measure.unit;
  if (!sites || allSame(sites)) {
    const t = sites ? sites[0].target : d.target;
    return t ? `${symbol(t)}${one(t, unit)}${perInterval}` : 'Not set';
  }
  const s = spread(sites);
  if (!s) return 'Not set';
  return `${symbol(sites[0].target)}${formatGoalRange(s.lo, s.hi, unit)}${perInterval} by site`;
}

/** Sentence form for the Definition and Review: "At least 60%", "At least 60% at every site", "At least 58–62%, by site". */
export function describeTargetSentence(d: Def, perInterval = ''): string | null {
  const sites = getSiteTargets(d);
  const unit = d.measure.unit;
  const t = sites ? sites[0].target : d.target;
  if (!t || !hasCompleteTarget(d)) return null;
  const lead = t.kind === 'atLeast' ? 'At least ' : t.kind === 'atMost' ? 'At most ' : 'Within ';
  if (!sites) return `${lead}${one(t, unit)}${perInterval}`;
  if (allSame(sites)) return `${lead}${one(t, unit)}${perInterval} at every site`;
  const s = spread(sites) as { lo: number; hi: number };
  return `${lead}${formatGoalRange(s.lo, s.hi, unit)}${perInterval}, by site`;
}

/** Each site's target in words, for the drawer and the review: [{ name: "Lincoln Elementary", text: "≥ 62%" }]. */
export function listSiteTargets(d: Def, perInterval = ''): Array<{ siteId: number; name: string; text: string }> {
  return (getSiteTargets(d) ?? []).map(s => ({
    siteId: s.siteId,
    name: getSiteById(s.siteId)?.siteName ?? `Site ${s.siteId}`,
    text: `${symbol(s.target)}${one(s.target, d.measure.unit)}${perInterval}`,
  }));
}

/** Statement phrase after "at least"/"at most"/"within": "60%" or "58–62% by site". */
export function statementTargetValue(d: Def): string | null {
  const sites = getSiteTargets(d);
  if (!sites) return d.target && isComplete(d.target) ? one(d.target, d.measure.unit) : null;
  if (!hasCompleteTarget(d)) return null;
  if (allSame(sites)) return one(sites[0].target, d.measure.unit);
  const s = spread(sites) as { lo: number; hi: number };
  return `${formatGoalRange(s.lo, s.hi, d.measure.unit)} by site`;
}
