import { describe, it, expect } from 'vitest';
import type { FeedbackRecord } from '../types/feedbackTypes';
import {
  ITEM_CATALOG,
  KPI_CATALOG,
  SCHOOLIE_PROMPT_CATALOG,
  classifyFeedback,
  getCatalogItems,
  getScopeLabel,
  normalizeKpiKey,
} from './feedbackCatalog';
import { applyFilters, DEFAULT_FILTERS } from '../components/Settings/Feedback/feedbackHelpers';

function rec(partial: Partial<FeedbackRecord>): FeedbackRecord {
  return {
    feedbackId: 'x',
    userId: 'u',
    districtId: 'd',
    platform: 'SchoolCafe',
    feedbackType: 'Schoolie',
    sourceEntryPoint: 'KpiDrawer',
    promptType: 'product_feedback',
    promptVersion: 1,
    feedbackValue: 'thumbs_up',
    createdAt: '2026-05-01T00:00:00.000Z',
    ...partial,
  };
}

describe('catalog', () => {
  it('lists all 17 KPIs, one KPI detail item and one Schoolie analysis prompt each', () => {
    expect(KPI_CATALOG).toHaveLength(17);
    expect(getCatalogItems('KpiDetail')).toHaveLength(17);
    expect(KPI_CATALOG.map(k => k.label)).toEqual(expect.arrayContaining(['A La Carte', 'Reimbursement']));
    KPI_CATALOG.forEach(k => {
      expect(SCHOOLIE_PROMPT_CATALOG.some(p => p.id === k.schooliePromptId)).toBe(true);
    });
  });

  it('has unique item keys', () => {
    const keys = ITEM_CATALOG.map(i => i.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('normalizeKpiKey', () => {
  it('handles aliases, single-school suffixes and unknowns', () => {
    expect(normalizeKpiKey('PNA')).toBe('PAID_NOT_APPLIED');
    expect(normalizeKpiKey('MPLH_SingleSchool')).toBe('MPLH');
    expect(normalizeKpiKey('PNA_SingleSchool')).toBe('PAID_NOT_APPLIED');
    expect(normalizeKpiKey('Schoolie')).toBeNull();
    expect(normalizeKpiKey(undefined)).toBeNull();
  });
});

describe('classifyFeedback', () => {
  it('Insights dashboard', () => {
    const c = classifyFeedback(rec({ feedbackType: 'Insights', sourceEntryPoint: 'Dashboard', analysisIdentifier: 'InsightsDashboard' }));
    expect(c.item.key).toBe('InsightsDashboard:insights_dashboard');
  });

  it('KPI detail drawer via kpiIdentifier', () => {
    const c = classifyFeedback(rec({ feedbackType: 'Insights', kpiIdentifier: 'WASTE', analysisIdentifier: 'WASTE' }));
    expect(c.item.key).toBe('KpiDetail:WASTE');
  });

  it('older KPI detail rows without kpiIdentifier fall back to the analysis id', () => {
    expect(classifyFeedback(rec({ feedbackType: 'Insights', analysisIdentifier: 'MPLH' })).item.key).toBe('KpiDetail:MPLH');
    expect(classifyFeedback(rec({ feedbackType: 'Insights', analysisIdentifier: 'PNA_SingleSchool' })).item.key).toBe('KpiDetail:PAID_NOT_APPLIED');
  });

  it('Schoolie by recorded prompt id', () => {
    const c = classifyFeedback(rec({ sourceEntryPoint: 'CompareSites', analysisIdentifier: 'performance_comparison' }));
    expect(c.item.key).toBe('Schoolie:performance_comparison');
  });

  it('Schoolie KPI analysis via kpiIdentifier, separate from the KPI drawer item', () => {
    const c = classifyFeedback(rec({ kpiIdentifier: 'MPLH' }));
    expect(c.area).toBe('Schoolie');
    expect(c.item.key).toBe('Schoolie:mplh');
    expect(c.item.label).toBe('MPLH Analysis');
  });

  it('pre-attribution Schoolie rows are inferred from the entry point', () => {
    expect(classifyFeedback(rec({ sourceEntryPoint: 'TrendAnalysis' })).item.key).toBe('Schoolie:trend_analysis');
    expect(classifyFeedback(rec({ sourceEntryPoint: 'Dashboard' })).item.key).toBe('Schoolie:insights');
  });

  it('Schoolie rows with no attribution stay visible as unattributed', () => {
    const c = classifyFeedback(rec({ analysisIdentifier: 'Schoolie' }));
    expect(c.area).toBe('Schoolie');
    expect(c.item.key).toBe('Schoolie:unattributed');
  });

  it('Reports', () => {
    expect(classifyFeedback(rec({ feedbackType: 'Reports', sourceEntryPoint: 'Dashboard' })).item.key).toBe('Reports:reports_dashboard');
  });
});

describe('getScopeLabel', () => {
  it('reads drawerType, or the single-school suffix on older rows', () => {
    expect(getScopeLabel(rec({ drawerType: 'Site' }))).toBe('Single School');
    expect(getScopeLabel(rec({ drawerType: 'District' }))).toBe('District');
    expect(getScopeLabel(rec({ analysisIdentifier: 'ENP_SingleSchool' }))).toBe('Single School');
    expect(getScopeLabel(rec({}))).toBeUndefined();
  });
});

describe('applyFilters', () => {
  const data = [
    rec({ feedbackId: '1', feedbackType: 'Insights', kpiIdentifier: 'MPLH' }),
    rec({ feedbackId: '2', kpiIdentifier: 'MPLH' }),
    rec({ feedbackId: '3', feedbackType: 'Reports', sourceEntryPoint: 'Dashboard', createdAt: '2026-06-15T00:00:00.000Z' }),
  ];

  it('filters by area and item', () => {
    expect(applyFilters(data, { ...DEFAULT_FILTERS, area: 'KpiDetail' }).map(r => r.feedbackId)).toEqual(['1']);
    expect(applyFilters(data, { ...DEFAULT_FILTERS, item: 'Schoolie:mplh' }).map(r => r.feedbackId)).toEqual(['2']);
  });

  it('filters by date', () => {
    expect(applyFilters(data, { ...DEFAULT_FILTERS, startDate: '2026-06-01' }).map(r => r.feedbackId)).toEqual(['3']);
  });
});
