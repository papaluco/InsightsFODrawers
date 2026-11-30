import { describe, it, expect } from 'vitest';
import type { FeedbackRecord } from '../../../types/feedbackTypes';
import {
  DEFAULT_FILTERS,
  applyFilters,
  getFilterChips,
  getReviewStatus,
  helpfulColorClass,
} from './feedbackHelpers';

function rec(partial: Partial<FeedbackRecord>): FeedbackRecord {
  return {
    feedbackId: 'x',
    userId: 'u',
    districtId: 'district-001',
    platform: 'SchoolCafe',
    feedbackType: 'Insights',
    sourceEntryPoint: 'KpiDrawer',
    kpiIdentifier: 'MPLH',
    promptType: 'product_feedback',
    promptVersion: null,
    feedbackValue: 'thumbs_up',
    createdAt: '2026-10-01T00:00:00.000Z',
    contextJson: { districtName: 'Mercer County District' },
    ...partial,
  };
}

describe('review status', () => {
  it('treats records without a status as new', () => {
    expect(getReviewStatus(rec({}))).toBe('new');
    expect(getReviewStatus(rec({ reviewStatus: 'actioned' }))).toBe('actioned');
  });

  it('filters by status', () => {
    const data = [rec({ feedbackId: '1' }), rec({ feedbackId: '2', reviewStatus: 'reviewed' })];
    expect(applyFilters(data, { ...DEFAULT_FILTERS, status: 'new' }).map(r => r.feedbackId)).toEqual(['1']);
    expect(applyFilters(data, { ...DEFAULT_FILTERS, status: 'reviewed' }).map(r => r.feedbackId)).toEqual(['2']);
  });
});

describe('helpfulColorClass', () => {
  it('uses the same 80 / 70 cutoffs as High and Low Performing', () => {
    expect(helpfulColorClass(0.8)).toBe('text-green-600');
    expect(helpfulColorClass(0.79)).toBe('text-amber-600');
    expect(helpfulColorClass(0.7)).toBe('text-amber-600');
    expect(helpfulColorClass(0.69)).toBe('text-red-500');
  });
});

describe('getFilterChips', () => {
  it('is empty with no filters', () => {
    expect(getFilterChips(DEFAULT_FILTERS, [])).toEqual([]);
  });

  it('describes every active filter in readable terms', () => {
    const chips = getFilterChips(
      { ...DEFAULT_FILTERS, area: 'KpiDetail', item: 'KpiDetail:MPLH', status: 'actioned', platform: 'SchoolCafe', district: 'district-001' },
      [rec({})]
    );
    expect(chips).toEqual([
      { label: 'Area', value: 'KPI Detail' },
      { label: 'Item', value: 'MPLH' },
      { label: 'Status', value: 'Actioned' },
      { label: 'Platform', value: 'SchoolCafé' },
      { label: 'District', value: 'Mercer County District' },
    ]);
  });
});
