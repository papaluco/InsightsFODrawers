import { ICSVReportData } from '../CSVContract';
import { FeedbackRecord } from '../../../../types/feedbackTypes';
import { FEEDBACK_COLUMNS } from './csvFeedbackUsageAdapter';

/** @param filtered true when `data` is a filtered subset — reflected in the file name */
export const CSVFeedbackDashAdapter = (data: FeedbackRecord[], filtered = false): ICSVReportData => {
  const district = 'Katy_ISD';
  const allKeys = FEEDBACK_COLUMNS.map(c => c.key);
  const headers = FEEDBACK_COLUMNS.map(c => c.label);
  const colByKey = new Map(FEEDBACK_COLUMNS.map(c => [c.key, c]));

  const rows = data.map(record =>
    allKeys.map(k => {
      const val = String(colByKey.get(k)!.getValue(record));
      if (val.includes(',') || val.includes('"')) return `"${val.replace(/"/g, '""')}"`;
      return val;
    })
  );

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, '-')
    .slice(0, 19);

  return {
    fileName: `Product_Feedback_${filtered ? 'Filtered' : 'Full'}_${district}_${timestamp}.csv`,
    headers,
    rows,
  };
};
