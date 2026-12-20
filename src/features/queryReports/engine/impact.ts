// Impact check (brief A3 and "Report health" item 2): what a Data Dictionary change does to the reports that use it. Pure TypeScript.
// The dependency index (which reports use which table or column) comes from the database (qr_admin_impact); this decides the effect.

export interface ImpactReport {
  id: string;
  name: string;
  kind: 'Report' | 'Template';
  ownerName: string | null;
  scheduled: boolean;
  distributed: boolean;
  /** "DE_Vendor.Description" or "DE_Vendor": what the report uses that the change touches. */
  uses: string[];
}

export type ChangeKind = 'Hidden' | 'Blocked' | 'PII' | 'ScopeChange' | 'RemoveLink' | 'Visible';

export type Effect = 'Breaks' | 'Needs attention' | 'No effect';

/** Blocked and a table going out of scope stop the report; Hidden and PII only restrict it for some users. */
export function effectOf(change: ChangeKind): Effect {
  switch (change) {
    case 'Blocked':
    case 'ScopeChange':
    case 'RemoveLink':
      return 'Breaks';
    case 'Hidden':
    case 'PII':
      return 'Needs attention';
    default:
      return 'No effect';
  }
}

export const EFFECT_TEXT: Record<Effect, (uses: string) => string> = {
  Breaks: (u) => `Stops working: it uses ${u}.`,
  'Needs attention': (u) => `Keeps working for CyberSoft, but district users lose ${u}.`,
  'No effect': () => 'Not affected.',
};

export interface ImpactSummary {
  total: number;
  reports: number;
  templates: number;
  schedules: number;
  effect: Effect;
  /** "Used by 14 reports, 3 schedules, 2 templates". */
  text: string;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function summarizeImpact(list: ImpactReport[], change: ChangeKind): ImpactSummary {
  const reports = list.filter((r) => r.kind === 'Report').length;
  const templates = list.filter((r) => r.kind === 'Template').length;
  const schedules = list.filter((r) => r.scheduled).length;
  const parts = [plural(reports, 'report'), plural(schedules, 'schedule'), plural(templates, 'template')];
  return { total: list.length, reports, templates, schedules, effect: effectOf(change), text: `Used by ${parts.join(', ')}` };
}

/** The strongest change of several made together (Blocked beats Hidden). */
export function strongestChange(changes: ChangeKind[]): ChangeKind {
  const order: ChangeKind[] = ['Blocked', 'ScopeChange', 'RemoveLink', 'Hidden', 'PII', 'Visible'];
  return order.find((c) => changes.includes(c)) ?? 'Visible';
}
