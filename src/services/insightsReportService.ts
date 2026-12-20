import { UnifiedReport, ReportHistoryItem, ReportSource } from '../types/ReportTypes';
import { mockReportData } from '../data/mockReportData';
import { mockReportHistoryData } from '../data/mockReportHistoryData';
import reportResponse from '../data/report_response.json';
import { viewerFor } from '../features/queryReports/access/access';
import { rememberQrReports } from '../features/queryReports/insights/qrCache';
import { listReports, listRecentRuns, toggleFavorite, type SavedReport } from '../features/queryReports/service/reportsService';
import { usePrototypeStore } from '../features/queryReports/store/prototypeStore';
import { MODULE_LABEL } from '../features/queryReports/sc/listModel';

const reportStore: UnifiedReport[] = mockReportData.map(r => ({ ...r }));
const reportHistoryStore: ReportHistoryItem[] = [...mockReportHistoryData];

let histIdCounter = reportHistoryStore.length + 1;

// --- Query Reports (Prompt 3, decision 94): QR rows come from the Query Reports service, for whoever the prototype bar says is
// using the app. Data Source shows "All". The mock rows above are untouched. -----------------------------------------------
const currentViewer = () => {
  const s = usePrototypeStore.getState();
  return viewerFor(s.personaId, s.regionId, s.piiViewer);
};
const isQrId = (id: string) => /^qr_\d+$/.test(id);

const toUnified = (r: SavedReport): UnifiedReport => ({
  id: r.id, name: r.name, description: r.description ?? '', module: MODULE_LABEL[r.module], dataSource: 'All', sourceType: ReportSource.QueryReport,
  owner: r.ownerName ?? '', isStarred: r.isFavorite, isScheduled: r.scheduled, distributionChannels: r.distributedMethods, lastRunDate: r.lastRun,
});

async function queryReports(): Promise<UnifiedReport[]> {
  try {
    const list = await listReports(currentViewer());
    rememberQrReports(list);
    return list.map(toUnified);
  } catch {
    return [];
  }
}

async function queryReportRuns(): Promise<ReportHistoryItem[]> {
  try {
    const runs = await listRecentRuns(currentViewer());
    return runs.map((r) => ({
      id: `qr-run-${r.id}`, reportId: r.reportId, name: r.name, module: MODULE_LABEL[r.module], dataSource: 'All', sourceType: ReportSource.QueryReport,
      runDate: r.startedOn, status: r.status === 'Success' ? 'Success' as const : 'Failure' as const,
      distributionDetails: { channels: [r.trigger], recipients: r.runBy },
    }));
  } catch {
    return [];
  }
}

export async function getReports(): Promise<UnifiedReport[]> {
  await delay(100);
  return [...reportStore, ...(await queryReports())];
}

export async function getReportHistory(reportId?: string): Promise<ReportHistoryItem[]> {
  await delay(75);
  const all = [...reportHistoryStore, ...(await queryReportRuns())];
  if (reportId) return all.filter(h => h.reportId === reportId);
  return all;
}

export async function toggleStarReport(id: string): Promise<UnifiedReport> {
  if (isQrId(id)) {
    await toggleFavorite(currentViewer(), id);
    const r = (await queryReports()).find((x) => x.id === id);
    if (!r) throw new Error(`Report ${id} not found`);
    return r;
  }
  await delay(50);
  const index = reportStore.findIndex(r => r.id === id);
  if (index === -1) throw new Error(`Report ${id} not found`);
  reportStore[index] = { ...reportStore[index], isStarred: !reportStore[index].isStarred };
  return { ...reportStore[index] };
}

export async function runReport(reportId: string): Promise<ReportHistoryItem> {
  await delay(1500);
  const report = reportStore.find(r => r.id === reportId);
  if (!report) throw new Error(`Report ${reportId} not found`);

  const newRun: ReportHistoryItem = {
    id: `hist-run-${String(histIdCounter++).padStart(3, '0')}`,
    reportId,
    name: report.name,
    module: report.module,
    dataSource: report.dataSource,
    sourceType: report.sourceType,
    runDate: new Date().toISOString(),
    status: 'Success',
    fileType: 'PDF',
    fileSize: '1.2 MB',
    fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    distributionDetails: { channels: ['Inbox'], recipients: 'current_user' },
  };

  reportHistoryStore.unshift(newRun);
  return newRun;
}

export async function getReportData(): Promise<unknown> {
  await delay(800);
  return reportResponse;
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
