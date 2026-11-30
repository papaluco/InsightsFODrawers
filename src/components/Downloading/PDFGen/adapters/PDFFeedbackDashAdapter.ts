import { IPDFDashReportData } from '../PDFDashContract';
import { FeedbackRecord } from '../../../../types/feedbackTypes';
import { USER_DISPLAY_NAMES, DISTRICT_DISPLAY_NAMES } from '../../../../data/mockFeedbackData';
import { pct } from '../../../Settings/Feedback/feedbackHelpers';
import { classifyFeedback, getItemFullLabel } from '../../../../services/feedbackCatalog';

/** @param filterChips the active dashboard filters; printed in the subtitle so the PDF says what it covers */
export const prepareFeedbackDashPDFData = (
  data: FeedbackRecord[],
  filterChips: { label: string; value: string }[] = []
): IPDFDashReportData => {
  const total = data.length;
  const helpfulCount = data.filter(r => r.feedbackValue === 'thumbs_up').length;
  const notHelpfulCount = total - helpfulCount;

  // By area
  const byType = new Map<string, { helpful: number; total: number }>();
  data.forEach(r => {
    const key = classifyFeedback(r).areaLabel;
    const entry = byType.get(key) ?? { helpful: 0, total: 0 };
    entry.total++;
    if (r.feedbackValue === 'thumbs_up') entry.helpful++;
    byType.set(key, entry);
  });

  // By item
  const byPrompt = new Map<string, { helpful: number; total: number }>();
  data.forEach(r => {
    const key = getItemFullLabel(classifyFeedback(r).item);
    const entry = byPrompt.get(key) ?? { helpful: 0, total: 0 };
    entry.total++;
    if (r.feedbackValue === 'thumbs_up') entry.helpful++;
    byPrompt.set(key, entry);
  });

  // By user
  const byUser = new Map<string, { helpful: number; total: number }>();
  data.forEach(r => {
    const key = USER_DISPLAY_NAMES[r.userId] ?? r.userId;
    const entry = byUser.get(key) ?? { helpful: 0, total: 0 };
    entry.total++;
    if (r.feedbackValue === 'thumbs_up') entry.helpful++;
    byUser.set(key, entry);
  });

  // By district
  const byDistrict = new Map<string, { helpful: number; total: number }>();
  data.forEach(r => {
    const key = (r.contextJson?.districtName as string) ?? DISTRICT_DISPLAY_NAMES[r.districtId] ?? r.districtId;
    const entry = byDistrict.get(key) ?? { helpful: 0, total: 0 };
    entry.total++;
    if (r.feedbackValue === 'thumbs_up') entry.helpful++;
    byDistrict.set(key, entry);
  });

  const toSortedRows = (map: Map<string, { helpful: number; total: number }>): (string | number)[][] =>
    [...map.entries()]
      .sort((a, b) => b[1].total - a[1].total)
      .map(([name, v]) => [name, v.total, v.helpful, notHelpfulCount >= 0 ? v.total - v.helpful : 0, pct(v.helpful, v.total)]);

  return {
    reportTitle: 'Product Feedback Dashboard',
    subTitle: [
      `${total} feedback record${total !== 1 ? 's' : ''} — ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`,
      filterChips.length > 0
        ? `Filtered by ${filterChips.map(c => `${c.label}: ${c.value}`).join(' · ')}`
        : 'All feedback',
    ].join(' — '),
    districtName: 'Katy ISD',
    generatedBy: {
      userName: 'Johnathon',
      timestamp: new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }),
    },
    sections: [
      {
        id: 'kpi',
        title: 'Feedback Overview',
        type: 'grid',
        metrics: [
          { label: 'Total Feedback', primaryValue: String(total), status: 'neutral' },
          {
            label: 'Helpful',
            primaryValue: `${helpfulCount}`,
            benchmark: `${pct(helpfulCount, total)} of total`,
            status: 'success',
          },
          {
            label: 'Not Helpful',
            primaryValue: `${notHelpfulCount}`,
            benchmark: `${pct(notHelpfulCount, total)} of total`,
            status: notHelpfulCount > helpfulCount ? 'danger' : 'neutral',
          },
        ],
      },
      {
        id: 'by-type',
        title: 'Feedback by Area',
        type: 'table',
        headers: ['Area', 'Total', 'Helpful', 'Not Helpful', '% Helpful'],
        rows: toSortedRows(byType),
      },
      {
        id: 'by-prompt',
        title: 'Feedback by Item',
        type: 'table',
        headers: ['Item', 'Total', 'Helpful', 'Not Helpful', '% Helpful'],
        rows: toSortedRows(byPrompt),
      },
      {
        id: 'by-user',
        title: 'Feedback by User',
        type: 'table',
        headers: ['User', 'Total', 'Helpful', 'Not Helpful', '% Helpful'],
        rows: toSortedRows(byUser),
      },
      {
        id: 'by-district',
        title: 'Feedback by District',
        type: 'table',
        headers: ['District', 'Total', 'Helpful', 'Not Helpful', '% Helpful'],
        rows: toSortedRows(byDistrict),
      },
    ],
  };
};
