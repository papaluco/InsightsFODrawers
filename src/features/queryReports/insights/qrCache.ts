// The saved reports behind the Reports Directory's QR rows (the directory's own row type has no owner, scope or mode), so the
// row actions can ask access/access.ts what the person may do. Filled each time the directory loads.

import { createContext, useContext } from 'react';
import type { UnifiedReport } from '../../../types/ReportTypes';
import { ReportSource } from '../../../types/ReportTypes';
import type { SavedReport } from '../service/reportsService';
import type { HostAction } from '../sc/workspace/ReportActionHost';

const cache = new Map<string, SavedReport>();
export const rememberQrReports = (list: SavedReport[]) => { cache.clear(); for (const r of list) cache.set(r.id, r); };
export const savedQrReport = (id: string) => cache.get(id);

export const isQr = (r: Pick<UnifiedReport, 'sourceType'>) => r.sourceType === ReportSource.QueryReport;

/** What a QR row can ask for: Run Now, the Query Reports drawers, or Edit (Queriosity). */
export type QrAction = 'run' | HostAction | 'edit';

/** The directory provides this; QR rows call it. */
export const QrActionsContext = createContext<(report: UnifiedReport, action: QrAction) => void>(() => undefined);
export const useQrActions = () => useContext(QrActionsContext);
