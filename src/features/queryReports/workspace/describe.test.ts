import { describe, expect, it } from 'vitest';
import { SAMPLE_REPORTS } from '../data/sampleContent';
import { loadTestDictionary } from '../engine/testFixtures';
import { describeConfiguration } from './describe';

const dict = loadTestDictionary();

describe('View Configuration: plain-English summary (brief screen 9)', () => {
  it('lists the columns, filters and the table the report reads from', () => {
    const r = SAMPLE_REPORTS.find((x) => x.id === 'qr_0001')!;
    const s = describeConfiguration(r.visual!, dict, r.parameters);
    expect(s.source).toBeTruthy();
    expect(s.columns.length).toBeGreaterThan(0);
    expect(s.filters.length).toBeGreaterThan(0);
  });
  it('describes a summary: measures, grouping and options', () => {
    const r = SAMPLE_REPORTS.find((x) => x.visual?.summarize)!;
    const s = describeConfiguration(r.visual!, dict, r.parameters);
    expect(s.summary.join(' ')).toMatch(/Grouped by/);
    expect(s.summary.join(' ')).toMatch(/count|sum|average/i);
  });
  it('mentions Top N and Distinct', () => {
    const base = SAMPLE_REPORTS[0].visual!;
    expect(describeConfiguration({ ...base, top: { value: 10, percent: true }, distinct: true }, dict, []).options).toEqual(['Top 10 percent rows', 'Distinct rows only']);
  });
});
