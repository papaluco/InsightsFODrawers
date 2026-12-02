import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS, filterRecords, sortRecords, DEFAULT_SORT } from './listView';
import {
  completedOrTarget, importBreakdown, reportDuration, DEFAULT_METRICS_FILTER, filterForMetrics, summarize, durationDays, REPORT_COLUMNS, reportRow,
  PIPELINE_STAGES, pipelineCounts, pipelineStage, healthSummary, milestoneAverages,
} from './metrics';
import { createSeed } from '../services/seed';
import { checklistCounts, checklistStatus } from './checklist';

const NOW = new Date().toISOString();
const { records } = createSeed();
const byName = (name: string) => records.find((r) => r.districtName === name)!;
const isOpen = (r: { status: string }) => r.status === 'Draft' || r.status === 'Active';

describe('seed data is realistic in volume and exercises every state', () => {
  it('has records in each lifecycle status', () => {
    const statuses = new Set(records.map((r) => r.status));
    for (const s of ['Draft', 'Active', 'Completed', 'Closed', 'Cancelled']) expect(statuses.has(s as never)).toBe(true);
  });
  it('has about 28 in flight, 26 completed and a handful cancelled, each district at most once', () => {
    expect(records.filter(isOpen).length).toBeGreaterThanOrEqual(25);
    expect(records.filter((r) => r.completedAt !== null).length).toBeGreaterThanOrEqual(24);
    expect(records.filter((r) => r.status === 'Cancelled').length).toBeGreaterThanOrEqual(3);
    expect(new Set(records.map((r) => r.districtId)).size).toBe(records.length);
  });
  it('includes records where answers are in different review states at the same time', () => {
    const mixed = records.filter((r) => {
      const c = checklistCounts(r);
      return c.approved > 0 && c.pending > 0 && c.notAnswered > 0;
    });
    expect(mixed.length).toBeGreaterThanOrEqual(3);
    expect(mixed.every((r) => checklistStatus(r) === 'In Progress')).toBe(true);
    expect(records.some((r) => checklistCounts(r).returned > 0)).toBe(true);
  });
  it('is deterministic, so the demo looks the same every time', () => {
    const again = createSeed().records;
    expect(again.map((r) => `${r.districtName}:${r.status}:${checklistStatus(r)}`)).toEqual(records.map((r) => `${r.districtName}:${r.status}:${checklistStatus(r)}`));
  });
});

describe('list presets and filters', () => {
  it('"All open" hides Closed and Cancelled; archived shows only those', () => {
    const open = filterRecords(records, { ...DEFAULT_FILTERS, preset: 'open' }, NOW);
    expect(open.some((r) => r.status === 'Closed' || r.status === 'Cancelled')).toBe(false);
    const archived = filterRecords(records, { ...DEFAULT_FILTERS, preset: 'archived' }, NOW);
    expect(archived.every((r) => r.status === 'Closed' || r.status === 'Cancelled')).toBe(true);
  });
  it('Needs attention finds the overdue Returned record and the one with a failed operation', () => {
    const names = filterRecords(records, { ...DEFAULT_FILTERS, preset: 'attention' }, NOW).map((r) => r.districtName);
    expect(names).toContain('Cedar Valley SD');
    expect(names).toContain('Oakmont ISD');
  });
  it('Awaiting review finds submitted checklists', () => {
    const found = filterRecords(records, { ...DEFAULT_FILTERS, preset: 'awaitingReview' }, NOW);
    expect(found.map((r) => r.districtName)).toContain('Riverbend USD');
    expect(found.every((r) => checklistCounts(r).pending > 0)).toBe(true);
  });
  it('searches by district name and defaults to most recently updated first', () => {
    const found = filterRecords(records, { ...DEFAULT_FILTERS, preset: 'all', search: 'lakeside' }, NOW);
    expect(found.map((r) => r.districtName)).toEqual(['Lakeside ISD']);
    const sorted = sortRecords(records, DEFAULT_SORT);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i - 1].updatedAt >= sorted[i].updatedAt).toBe(true);
  });
});

describe('metrics', () => {
  it('counts closed-but-completed records as completed implementations and averages duration', () => {
    const s = summarize(records, NOW);
    expect(s.total).toBe(records.length);
    expect(s.completed).toBe(records.filter((r) => r.completedAt !== null).length);
    expect(s.completed).toBeGreaterThanOrEqual(24);
    expect(s.cancelled).toBe(records.filter((r) => r.status === 'Cancelled').length);
    expect(s.averageDurationDays).not.toBeNull();
    expect(durationDays(byName('Summit County Schools'))).toBeGreaterThan(0);
  });
  it('does not show an average when nothing is completed', () => {
    expect(summarize(records.filter((r) => r.completedAt === null), NOW).averageDurationDays).toBeNull();
  });
  it('filters by status and by creation date range', () => {
    const cancelled = filterForMetrics(records, { ...DEFAULT_METRICS_FILTER, status: 'Cancelled' });
    expect(cancelled.length).toBeGreaterThanOrEqual(1);
    expect(cancelled.every((r) => r.status === 'Cancelled')).toBe(true);
    expect(filterForMetrics(records, { ...DEFAULT_METRICS_FILTER, from: '2999-01-01' })).toHaveLength(0);
  });
  it('report rows line up with the report columns (the grid and its CSV use both)', () => {
    for (const r of records) {
      const row = reportRow(r);
      expect(row).toHaveLength(REPORT_COLUMNS.length);
      expect(row[0]).toBe(r.districtName);
    }
    expect(REPORT_COLUMNS[0]).toBe('District');
  });
});

describe('pipeline: where open work is sitting', () => {
  it('places each named record at the right step', () => {
    expect(pipelineStage(byName('Lakeside ISD'))).toBe('Awaiting district');
    expect(pipelineStage(byName('Cedar Valley SD'))).toBe('Awaiting district'); // returned for correction
    expect(pipelineStage(byName('Riverbend USD'))).toBe('Awaiting review');
    expect(pipelineStage(byName('Oakmont ISD'))).toBe('Configuring');
  });
  it('only counts open records, and every open record lands in exactly one step', () => {
    expect(pipelineStage(byName('Summit County Schools'))).toBeNull(); // Completed
    expect(pipelineStage(byName('Harbor City USD'))).toBeNull(); // Closed
    expect(pipelineStage(byName('Pine Ridge ISD'))).toBeNull(); // Cancelled
    const counts = pipelineCounts(records);
    const total = PIPELINE_STAGES.reduce((n, s) => n + counts[s], 0);
    expect(total).toBe(records.filter(isOpen).length);
    for (const s of PIPELINE_STAGES) expect(counts[s]).toBeGreaterThan(0); // the seed fills every step
  });
});

describe('Data Exchange and fulfillment health', () => {
  it('adds up imports and settings across open records only', () => {
    const h = healthSummary(records);
    expect(h.openRecords).toBe(records.filter(isOpen).length);
    expect(h.imports.required).toBeGreaterThan(0);
    expect(h.imports.configured).toBeLessThanOrEqual(h.imports.required);
    expect(h.imports.verified).toBeLessThanOrEqual(h.imports.configured);
    expect(h.automated.completed + h.automated.failed + h.automated.pending).toBe(h.automated.total);
    expect(h.automated.failed).toBeGreaterThan(0); // Oakmont and the seeded apply-failure records
    expect(h.manual.completed).toBeLessThanOrEqual(h.manual.total);
  });
});

describe('time to milestones', () => {
  it('averages days from creation to each milestone over the records that reached it', () => {
    const m = milestoneAverages(records);
    expect(m.map((x) => x.label)).toEqual(['All answers submitted', 'All answers approved', 'Configuration complete', 'Data Exchange complete', 'Onboarding completed']);
    for (const x of m) {
      expect(x.count).toBeGreaterThan(0);
      expect(x.days).toBeGreaterThan(0);
    }
    expect(m[0].count).toBeGreaterThanOrEqual(m[4].count); // everything completed was also submitted
    expect(m[0].days!).toBeLessThan(m[4].days!);
  });
  it('reports no average when nobody has reached a milestone', () => {
    expect(milestoneAverages([]).every((x) => x.days === null && x.count === 0)).toBe(true);
  });
});

describe('report: completed or target, and duration', () => {
  const open = records.find((r) => r.status === 'Active')!;
  const done = records.find((r) => r.completedAt !== null)!;
  it('shows the completion date when completed, else the target (due) date', () => {
    expect(completedOrTarget(done)).toEqual({ date: done.completedAt!.slice(0, 10), isTarget: false });
    expect(completedOrTarget(open)).toEqual({ date: open.dueDate, isTarget: true });
    expect(reportRow(open)[REPORT_COLUMNS.indexOf('Completed / Target Date')]).toBe(`${open.dueDate} (target)`);
  });
  it('duration of an open record is whole days since it was created', () => {
    const now = new Date(Date.parse(open.createdAt) + 10.6 * 86_400_000).toISOString();
    expect(reportDuration(open, now)).toBe(10);
    expect(reportDuration(done)).toBe(durationDays(done));
  });
});

describe('imports breakdown', () => {
  it('splits every required import into not configured / configured / ran successfully', () => {
    const rows = importBreakdown(records);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.notConfigured + r.configured + r.ran).toBe(r.total);
    expect(rows[0].name).toBe('Student Import');
  });
});
