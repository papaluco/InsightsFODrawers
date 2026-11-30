/**
 * Seed the Supabase `feedback` table with realistic Product Feedback data covering every area and
 * item in the catalog: the Insights dashboard, all 15 KPI detail drawers, every Schoolie prompt,
 * and the Reports dashboard.
 *
 * Deterministic: the same rows are generated on every run. Every row is tagged with
 * context_json.seed = 'product_feedback_v1'; re-running replaces the previous seed rows and never
 * touches real feedback.
 *
 * Usage (Node 22.18+ runs TypeScript directly):
 *   node scripts/seed-product-feedback.ts            # replace seed rows in Supabase
 *   node scripts/seed-product-feedback.ts --dry-run  # print a summary only
 *   node scripts/seed-product-feedback.ts --sql supabase/seed/product_feedback_seed.sql
 *                                                    # also write a plain SQL file
 *
 * Reads VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or VITE_SUPABASE_ANON_KEY) from .env.
 *
 * Remove the seed data:
 *   delete from feedback where context_json->>'seed' = 'product_feedback_v1';
 */
import * as dotenv from 'dotenv';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { KPI_CATALOG, SCHOOLIE_PROMPT_CATALOG } from '../src/services/feedbackCatalog.ts';

dotenv.config();

export const SEED_TAG = 'product_feedback_v1';

// ─── Deterministic random ─────────────────────────────────────────────────────

let state = 77201;
function rand(): number {
  state |= 0; state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

// Second, independent stream for thumbs-up comments and review notes. Keeping it separate means
// adding these didn't change any of the original rows, rates or dates.
let state2 = 2026113;
function rand2(): number {
  state2 |= 0; state2 = (state2 + 0x6d2b79f5) | 0;
  let t = Math.imul(state2 ^ (state2 >>> 15), 1 | state2);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick2 = <T,>(arr: T[]): T => arr[Math.floor(rand2() * arr.length)];
function weighted<T>(entries: [T, number][]): T {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [v, w] of entries) { r -= w; if (r <= 0) return v; }
  return entries[entries.length - 1][0];
}

// ─── People and places (names match USER_DISPLAY_NAMES / DISTRICT_DISPLAY_NAMES) ─

const DISTRICTS: Record<string, { name: string; platform: 'SchoolCafe' | 'PrimeroEdge'; sites: string[] }> = {
  'district-001': { name: 'Mercer County District', platform: 'SchoolCafe', sites: ['Jefferson Elementary', 'Lincoln Middle School', 'Mercer High School', 'Oak Grove Elementary'] },
  'district-002': { name: 'Riverside USD', platform: 'PrimeroEdge', sites: ['Riverside High School', 'Canyon View Elementary', 'Bayside Middle School'] },
  'district-003': { name: 'Lakeview ISD', platform: 'SchoolCafe', sites: ['Lakeview Elementary', 'Northshore Middle School', 'Lakeview High School'] },
  'district-004': { name: 'Summit Valley Schools', platform: 'SchoolCafe', sites: ['Summit Elementary', 'Valley Ridge Middle School', 'Summit Valley High School'] },
  'district-005': { name: 'Prairie Ridge District', platform: 'PrimeroEdge', sites: ['Prairie Ridge Elementary', 'Meadowlark Middle School', 'Prairie Ridge High School'] },
};

// [userId, districtId, activity weight]
const USERS: [string, string, number][] = [
  ['user-001', 'district-001', 9], ['user-002', 'district-001', 6], ['user-007', 'district-001', 4],
  ['user-003', 'district-002', 7], ['user-009', 'district-002', 3],
  ['user-004', 'district-003', 6], ['user-010', 'district-003', 4],
  ['user-006', 'district-004', 5], ['user-011', 'district-004', 3],
  ['user-005', 'district-005', 6], ['user-008', 'district-005', 4], ['user-012', 'district-005', 2],
];

// ─── Reasons per feedback_type (match FEEDBACK_REASONS in feedbackConstants.ts) ─

const REASONS: Record<string, string[]> = {
  Schoolie: ['incorrect_data', 'too_vague', 'not_useful', 'missing_recommendation', 'hard_to_understand'],
  Insights: ['incorrect_data', 'misleading', 'too_vague', 'not_actionable'],
  Reports: ['incorrect_data', 'missing_data', 'formatting_issue', 'not_useful'],
};

// ─── Item specs ───────────────────────────────────────────────────────────────

interface Phase { from: string; version: number; helpful: number }
interface ItemSpec {
  kind: 'kpi' | 'schoolie' | 'dashboard' | 'reports';
  id: string;
  label: string;
  weight: number;
  helpful: number;
  /** Optional prompt-version phases (Schoolie only), ordered by date */
  phases?: Phase[];
  activeFrom?: string;
  activeTo?: string;
  comments?: string[];
  kpiKey?: string;
}

const KPI_HELPFUL: Record<string, [number, number]> = {
  // key: [weight, helpful rate]
  MPLH: [14, 0.84], PAID_NOT_APPLIED: [10, 0.78], ENP: [10, 0.74], WASTE: [8, 0.71],
  BREAKFAST: [6, 0.82], LUNCH: [6, 0.85], SUPPER: [3, 0.8], SNACK: [3, 0.77],
  MEAL_EQUIVALENTS: [4, 0.66], MEALS: [5, 0.86], ECON_DISADVANTAGED: [4, 0.69], REVENUE: [7, 0.58], ALA_CARTE: [4, 0.73], REIMBURSEMENT: [5, 0.81],
  INV_VALUE: [4, 0.75], INV_TURNOVER: [3, 0.62], PHYS_INV_DISCREPANCY: [4, 0.47],
};

const KPI_COMMENTS: Record<string, string[]> = {
  MPLH: ['Need to see MPLH by serving line, not just by site.', 'Labor hours for our central kitchen are double counted.'],
  PAID_NOT_APPLIED: ['The PNA list should link straight to the student application.', 'Counts do not match our eligibility report.'],
  ENP: ['Benchmark is not explained anywhere in the drawer.', 'Would like ENP trend by month, not just a total.'],
  WASTE: ['Returned-to-stock items are still showing up as waste.', 'Need waste broken out by menu item.'],
  ALA_CARTE: ['Would like a la carte sales broken out by item category.', 'Snack bar sales at the high school are not included.'],
  REIMBURSEMENT: ['Severe need breakfast rate is not reflected in the totals.'],
  REVENUE: ['Revenue does not include our catering income.', 'Projected revenue is way off for summer months.', 'Ala carte sales are missing from the totals.'],
  PHYS_INV_DISCREPANCY: ['Discrepancy numbers include items we transferred between sites.', 'Not clear whether the count date or the posting date is used.', 'Cannot tell which items are driving the discrepancy.'],
  INV_TURNOVER: ['Turnover for commodity items looks wrong.'],
  MEAL_EQUIVALENTS: ['MEQ conversion factor for ala carte is not what our state uses.'],
  ECON_DISADVANTAGED: ['Direct certification counts are lagging by a month.'],
};

const SCHOOLIE_SPECS: Omit<ItemSpec, 'kind' | 'label'>[] = [
  { id: 'insights', weight: 9, helpful: 0.76 },
  { id: 'trend_analysis', weight: 8, helpful: 0.6, phases: [
    { from: '2026-06-01', version: 1, helpful: 0.45 },
    { from: '2026-09-01', version: 2, helpful: 0.74 },
  ] },
  { id: 'compare_sites', weight: 6, helpful: 0.48, activeTo: '2026-09-30' },
  { id: 'performance_comparison', weight: 8, helpful: 0.81, activeFrom: '2026-10-01' },
  { id: 'workspace', weight: 5, helpful: 0.7 },
  { id: 'schoolie_feedback', weight: 2, helpful: 0.88 },
  { id: 'mplh', weight: 7, helpful: 0.8, phases: [
    { from: '2026-06-01', version: 2, helpful: 0.7 },
    { from: '2026-08-15', version: 3, helpful: 0.87 },
  ] },
  { id: 'pna', weight: 5, helpful: 0.72 },
  { id: 'enp', weight: 5, helpful: 0.68, phases: [
    { from: '2026-06-01', version: 1, helpful: 0.6 },
    { from: '2026-10-15', version: 2, helpful: 0.78 },
  ] },
  { id: 'waste', weight: 4, helpful: 0.63 },
  { id: 'breakfast', weight: 3, helpful: 0.83 },
  { id: 'lunch', weight: 3, helpful: 0.85 },
  { id: 'supper', weight: 1, helpful: 0.75 },
  { id: 'snack', weight: 1, helpful: 0.8 },
  { id: 'meqs', weight: 2, helpful: 0.64 },
  { id: 'meals', weight: 2, helpful: 0.82 },
  { id: 'eco_dis', weight: 2, helpful: 0.7 },
  { id: 'revenue', weight: 3, helpful: 0.55 },
  { id: 'ala_carte', weight: 2, helpful: 0.7 },
  { id: 'reimbursement', weight: 2, helpful: 0.79 },
  { id: 'inv_value', weight: 2, helpful: 0.72 },
  { id: 'inv_turnover', weight: 1, helpful: 0.66 },
  { id: 'inv_discrepancy', weight: 2, helpful: 0.5 },
];

const SCHOOLIE_COMMENTS: Record<string, string[]> = {
  trend_analysis: ['Just restates the chart instead of explaining why the trend changed.', 'Mentions a dip but no suggestion for what to do about it.'],
  compare_sites: ['Did not clearly show which sites were outliers.', 'Needs to highlight top and bottom performers clearly.'],
  insights: ['Summary was too generic for our district.', 'Would like school-level breakdowns in the summary.'],
  workspace: ['Answered a different question than the one I asked.'],
  revenue: ['Recommendations ignore that we already raised meal prices.'],
  inv_discrepancy: ['Told me the discrepancy exists but not which items caused it.'],
  waste: ['Suggestions were not realistic for an elementary kitchen.'],
};

const SCHOOLIE_RESPONSES: Record<string, string> = {
  insights: 'Across 18 schools, 12 are meeting their MPLH target. Lincoln Middle School and Oak Grove Elementary are the furthest below target and account for most of the district gap.',
  trend_analysis: 'Participation rose 4.2% over the last 3 months, driven mainly by breakfast. Lunch participation is flat, and supper declined after the summer program ended.',
  compare_sites: 'Jefferson Elementary outperforms Lincoln Middle School on MPLH (17.1 vs 13.4) and breakfast participation (31% vs 18%).',
  performance_comparison: 'Compared with the prior period, 9 of 15 KPIs improved. Needs attention: Waste (+1.8 pts) and Physical Inventory Discrepancy, both above target at 3 sites.',
  workspace: 'Here is a summary of the KPIs you pinned to your workspace, with the three biggest changes since last week.',
  schoolie_feedback: 'Feedback is 74% helpful overall. KPI detail drawers rate highest; Revenue and Inventory Discrepancy are the most common sources of negative feedback.',
};

/**
 * Current prompt-library versions (src/data/mockSchoolieData.ts) for prompts without phases above.
 * Prompts not listed are at v1. Phased prompts end on their library version.
 */
const SCHOOLIE_LIBRARY_VERSIONS: Record<string, number> = { workspace: 4, insights: 3 };

const POSITIVE_COMMENTS: Record<ItemSpec['kind'], string[]> = {
  kpi: ['Exactly what I needed for my board report.', 'Love the single-school drill down.', 'The benchmark comparison makes this easy to explain to principals.'],
  schoolie: ['Saved me an hour of digging through reports.', 'The recommendations were specific to our schools.', 'Clear and to the point.'],
  dashboard: ['Everything I need on one screen.', 'Much faster than pulling the old reports.'],
  reports: ['Exports cleanly into our state template.', 'The scheduled report saves me every Monday.'],
};

// Internal reviewers (USER_DISPLAY_NAMES in mockFeedbackData.ts)
const REVIEWERS = ['user_demo_001', 'reviewer-002'];
const ACTIONED_NOTES = [
  'Logged as a bug; fix scheduled for the next release.',
  'Data issue confirmed with the district and corrected.',
  'Shared with the AI team; prompt updated.',
  'Added to the backlog for the Q1 roadmap.',
];
const REVIEWED_NOTES = [
  "Talked to the customer. They were looking at last year's data.",
  'Called the director and walked through how the benchmark is calculated.',
  'Expected behavior. Sent the help article to the user.',
  'Duplicate of an issue we are already tracking.',
];
const POSITIVE_REVIEW_NOTES = ['Shared with the team as a positive example.', 'Good quote for the customer newsletter.'];

const DASHBOARD_COMMENTS = ['Would like to pin my own KPIs to the top of the dashboard.', 'The dashboard takes a while to load on Monday mornings.', 'Need a way to compare this year to last year on the cards.'];
const REPORTS_COMMENTS = ['Exported Excel file loses the column formatting.', 'Need a site filter on the production report.', 'Report took over a minute to generate.'];

function buildItems(): { area: 'KpiDetail' | 'Schoolie' | 'InsightsDashboard' | 'Reports'; areaCount: number; items: ItemSpec[] }[] {
  const promptLabel = new Map(SCHOOLIE_PROMPT_CATALOG.map(p => [p.id, p.label]));
  const kpiByPrompt = new Map(KPI_CATALOG.map(k => [k.schooliePromptId, k.key]));
  return [
    {
      area: 'KpiDetail', areaCount: 270,
      items: KPI_CATALOG.map(k => ({
        kind: 'kpi', id: k.key, label: k.label, kpiKey: k.key,
        weight: KPI_HELPFUL[k.key][0], helpful: KPI_HELPFUL[k.key][1], comments: KPI_COMMENTS[k.key],
      })),
    },
    {
      area: 'Schoolie', areaCount: 310,
      items: SCHOOLIE_SPECS.map(s => ({
        ...s, kind: 'schoolie', label: promptLabel.get(s.id) ?? s.id,
        kpiKey: kpiByPrompt.get(s.id), comments: SCHOOLIE_COMMENTS[s.id],
      })),
    },
    { area: 'InsightsDashboard', areaCount: 95, items: [{ kind: 'dashboard', id: 'insights_dashboard', label: 'Insights Dashboard', weight: 1, helpful: 0.79, comments: DASHBOARD_COMMENTS }] },
    { area: 'Reports', areaCount: 65, items: [{ kind: 'reports', id: 'reports_dashboard', label: 'Reports Dashboard', weight: 1, helpful: 0.72, comments: REPORTS_COMMENTS }] },
  ];
}

// ─── Dates ────────────────────────────────────────────────────────────────────

// Relative feedback volume per month (summer is quiet, adoption grows through the fall)
const MONTH_WEIGHTS: [string, number][] = [
  ['2026-06', 0.6], ['2026-07', 0.45], ['2026-08', 1.0], ['2026-09', 1.3], ['2026-10', 1.45], ['2026-11', 1.35],
];
const LAST_DAY = '2026-11-27';

function randomDate(from?: string, to?: string): Date {
  for (let attempt = 0; attempt < 200; attempt++) {
    const month = weighted(MONTH_WEIGHTS);
    const day = 1 + Math.floor(rand() * 30);
    const d = new Date(`${month}-01T00:00:00Z`);
    d.setUTCDate(day);
    const iso = d.toISOString().slice(0, 10);
    if (iso.slice(0, 7) !== month || iso > LAST_DAY) continue;
    if (from && iso < from) continue;
    if (to && iso > to) continue;
    const dow = d.getUTCDay();
    if ((dow === 0 || dow === 6) && rand() < 0.9) continue; // mostly weekdays
    // 7am–5pm Central → 12:00–22:00 UTC
    d.setUTCHours(12 + Math.floor(rand() * 10), Math.floor(rand() * 60), Math.floor(rand() * 60));
    return d;
  }
  throw new Error(`No date available between ${from} and ${to}`);
}

function schoolYearRange(d: Date): string {
  const fmt = (x: Date) => x.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const syStart = new Date(Date.UTC(d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1, 6, 1));
  return `${fmt(syStart)} - ${fmt(d)}`;
}

// ─── Row generation ───────────────────────────────────────────────────────────

type Row = Record<string, unknown>;

function feedbackFor(spec: ItemSpec, up: boolean, reasonPool: string[]) {
  if (up) {
    // Anyone can now leave a comment on a thumbs-up
    const comment = rand2() < 0.15 ? pick2(POSITIVE_COMMENTS[spec.kind]) : null;
    return { feedback_value: 'thumbs_up', reason_codes: null, comment };
  }
  const reasons = new Set<string>([pick(reasonPool)]);
  if (rand() < 0.3) reasons.add(pick(reasonPool));
  let comment: string | null = null;
  if (spec.comments?.length && rand() < 0.4) {
    reasons.add('other');
    comment = pick(spec.comments);
  }
  return { feedback_value: 'thumbs_down', reason_codes: [...reasons], comment };
}

/** Internal review state: older complaints with comments are usually handled; recent ones are mostly new. */
function reviewFor(createdIso: string, up: boolean, hasComment: boolean) {
  const ageDays = (new Date(`${LAST_DAY}T23:00:00Z`).getTime() - new Date(createdIso).getTime()) / 86_400_000;
  const r = rand2();
  let status: 'new' | 'reviewed' | 'actioned' = 'new';
  if (!up && hasComment) status = ageDays > 21 ? (r < 0.55 ? 'actioned' : r < 0.9 ? 'reviewed' : 'new') : (r < 0.1 ? 'actioned' : r < 0.35 ? 'reviewed' : 'new');
  else if (!up) status = ageDays > 21 ? (r < 0.1 ? 'actioned' : r < 0.5 ? 'reviewed' : 'new') : (r < 0.1 ? 'reviewed' : 'new');
  else if (hasComment) status = r < 0.3 ? 'reviewed' : 'new';
  if (status === 'new') return { review_status: 'new', review_note: null, reviewed_by: null, reviewed_at: null };

  const reviewedAt = new Date(new Date(createdIso).getTime() + (1 + Math.floor(rand2() * 10)) * 86_400_000);
  const cap = new Date(`${LAST_DAY}T22:00:00Z`);
  const note = up
    ? pick2(POSITIVE_REVIEW_NOTES)
    : status === 'actioned' ? pick2(ACTIONED_NOTES) : (rand2() < 0.8 ? pick2(REVIEWED_NOTES) : null);
  return {
    review_status: status,
    review_note: note,
    reviewed_by: pick2(REVIEWERS),
    reviewed_at: (reviewedAt > cap ? cap : reviewedAt).toISOString(),
  };
}

/** Rows waiting for their rating: assigned per item so each item hits its designed helpful rate. */
interface Pending { row: Row; spec: ItemSpec; helpfulRate: number; reasonPool: string[]; group: string }

export function generateRows(): Row[] {
  const pending: Pending[] = [];
  for (const group of buildItems()) {
    for (let i = 0; i < group.areaCount; i++) {
      const spec = weighted(group.items.map(it => [it, it.weight] as [ItemSpec, number]));
      const created = randomDate(spec.activeFrom, spec.activeTo);
      const createdIso = created.toISOString();
      const day = createdIso.slice(0, 10);
      const [userId, districtId] = weighted(USERS.map(u => [u, u[2]] as [[string, string, number], number]));
      const district = DISTRICTS[districtId];
      const phase = spec.phases ? [...spec.phases].reverse().find(p => day >= p.from) : undefined;
      const helpfulRate = phase?.helpful ?? spec.helpful;
      const context: Record<string, unknown> = { seed: SEED_TAG, dateRange: schoolYearRange(created), districtName: district.name };
      const push = (row: Row, reasonPool: string[]) =>
        pending.push({ row, spec, helpfulRate, reasonPool, group: `${spec.kind}:${spec.id}:v${phase?.version ?? 1}` });

      const base: Row = {
        user_id: userId,
        district_id: districtId,
        platform: district.platform,
        created_at: createdIso,
        session_id: null,
        cache_status: null,
        prompt_text: null,
        response_json: null,
        response_text: null,
        // Only Schoolie responses have a prompt version
        prompt_version: null,
      };

      if (spec.kind === 'kpi') {
        const hasSiteDrawer = ['MPLH', 'PAID_NOT_APPLIED', 'ENP'].includes(spec.id);
        const isSite = hasSiteDrawer && rand() < 0.3;
        const drawerId = spec.id === 'PAID_NOT_APPLIED' ? 'PNA' : spec.id;
        if (isSite) context.siteName = pick(district.sites);
        push({
          ...base,
          feedback_type: 'Insights',
          source_entry_point: 'KpiDrawer',
          kpi_identifier: spec.id,
          analysis_identifier: isSite ? `${drawerId}_SingleSchool` : drawerId,
          drawer_type: isSite ? 'Site' : 'District',
          prompt_type: 'product_feedback',
          context_json: context,
        }, REASONS.Insights);
      } else if (spec.kind === 'schoolie') {
        const entry =
          spec.kpiKey ? 'KpiDrawer'
          : spec.id === 'trend_analysis' ? 'TrendAnalysis'
          : spec.id === 'performance_comparison' || spec.id === 'compare_sites' ? 'CompareSites'
          : spec.id === 'workspace' ? 'Workspace'
          : 'Dashboard';
        const kpiLabel = KPI_CATALOG.find(k => k.key === spec.kpiKey)?.label;
        push({
          ...base,
          feedback_type: 'Schoolie',
          source_entry_point: entry,
          kpi_identifier: spec.kpiKey ?? null,
          analysis_identifier: spec.id,
          drawer_type: spec.kpiKey ? 'District' : null,
          prompt_type: spec.kpiKey ? 'kpi_analysis' : spec.id,
          prompt_version: phase?.version ?? SCHOOLIE_LIBRARY_VERSIONS[spec.id] ?? 1,
          session_id: `sch-${Math.floor(rand() * 1e6).toString(36)}`,
          cache_status: rand() < 0.35 ? 'Cached' : 'NewlyGenerated',
          response_text: SCHOOLIE_RESPONSES[spec.id]
            ?? `${kpiLabel} for ${district.name} is ${rand() < 0.5 ? 'above' : 'below'} benchmark this period. ${pick(district.sites)} shows the largest change and is the best place to start.`,
          context_json: context,
        }, REASONS.Schoolie);
      } else {
        const isReports = spec.kind === 'reports';
        push({
          ...base,
          feedback_type: isReports ? 'Reports' : 'Insights',
          source_entry_point: 'Dashboard',
          kpi_identifier: null,
          analysis_identifier: isReports ? 'ReportsDashboard' : 'InsightsDashboard',
          drawer_type: null,
          prompt_type: 'product_feedback',
          context_json: context,
        }, isReports ? REASONS.Reports : REASONS.Insights);
      }
    }
  }
  // Rate each item (and prompt version) so it lands on its designed helpful rate — small items
  // would otherwise swing wildly by chance and blur the patterns the demo is meant to show.
  const groups = new Map<string, Pending[]>();
  pending.forEach(p => groups.set(p.group, [...(groups.get(p.group) ?? []), p]));
  const rows: Row[] = [];
  for (const members of groups.values()) {
    const order = members.map((_, i) => i).sort(() => rand() - 0.5);
    const helpfulCount = Math.round(members.length * members[0].helpfulRate);
    order.forEach((memberIndex, rank) => {
      const m = members[memberIndex];
      const up = rank < helpfulCount;
      const feedback = feedbackFor(m.spec, up, m.reasonPool);
      rows.push({ ...m.row, ...feedback, ...reviewFor(String(m.row.created_at), up, feedback.comment !== null) });
    });
  }
  return rows.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
}

// ─── SQL output ───────────────────────────────────────────────────────────────

function sqlValue(v: unknown): string {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) return `array[${v.map(x => sqlValue(x)).join(', ')}]::text[]`;
  if (typeof v === 'object') return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
  return `'${String(v).replace(/'/g, "''")}'`;
}

function toSql(rows: Row[]): string {
  const cols = Object.keys(rows[0]);
  const values = rows.map(r => `  (${cols.map(c => sqlValue(r[c])).join(', ')})`).join(',\n');
  return [
    `-- Product Feedback seed data (${rows.length} rows). Generated by scripts/seed-product-feedback.ts.`,
    `-- Re-runnable: removes the previous seed rows first. Real feedback is never touched.`,
    `begin;`,
    `delete from feedback where context_json->>'seed' = '${SEED_TAG}';`,
    `insert into feedback (${cols.join(', ')}) values`,
    `${values};`,
    `commit;`,
    '',
  ].join('\n');
}

// ─── Main ─────────────────────────────────────────────────────────────────────

function summarize(rows: Row[]) {
  const by = new Map<string, { n: number; up: number }>();
  rows.forEach(r => {
    const k = `${r.feedback_type} / ${r.kpi_identifier ?? r.analysis_identifier}`;
    const cur = by.get(k) ?? { n: 0, up: 0 };
    cur.n++; if (r.feedback_value === 'thumbs_up') cur.up++;
    by.set(k, cur);
  });
  [...by.entries()].sort().forEach(([k, v]) => console.log(`${k.padEnd(48)} ${String(v.n).padStart(4)}  ${Math.round((v.up / v.n) * 100)}% helpful`));
  const up = rows.filter(r => r.feedback_value === 'thumbs_up').length;
  console.log(`\nTotal ${rows.length} rows, ${Math.round((up / rows.length) * 100)}% helpful`);
}

async function main() {
  const args = process.argv.slice(2);
  const rows = generateRows();
  summarize(rows);

  const sqlIdx = args.indexOf('--sql');
  if (sqlIdx >= 0) {
    const path = args[sqlIdx + 1];
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, toSql(rows));
    console.log(`Wrote ${path}`);
  }
  if (args.includes('--dry-run')) return;

  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.VITE_SUPABASE_ANON_KEY ?? '';
  if (!url || !key) {
    console.error('Missing VITE_SUPABASE_URL and a Supabase key in .env');
    process.exit(1);
  }
  const supabase = createClient(url, key, { auth: { persistSession: false } });

  const { error: delError, count } = await supabase
    .from('feedback')
    .delete({ count: 'exact' })
    .eq('context_json->>seed', SEED_TAG);
  if (delError) throw new Error(`Removing previous seed rows failed: ${delError.message}`);
  console.log(`Removed ${count ?? 0} previous seed rows`);

  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase.from('feedback').insert(rows.slice(i, i + 200));
    if (error) throw new Error(`Insert failed at row ${i}: ${error.message}`);
  }
  console.log(`Inserted ${rows.length} seed rows`);
}

main().catch(err => { console.error(err); process.exit(1); });
