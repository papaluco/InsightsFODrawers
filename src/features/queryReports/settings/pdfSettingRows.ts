// Settings → System Settings: the Query Reports rows (plan 2.2). Reports: "PDF report title" and "PDF report subtitle" (brief A7);
// Queriosity (Prompt 3): Show Queriosity, Chart view and Pivot view (decision 97). They are shown in the
// existing System Settings grid as two extra rows under the Reports module, per district. Their values live in
// qr_app.pdf_template_value, not in the grid's mock data, so no existing setting changes. District admins edit them (District
// IT in the prototype, plan 9.2); everyone else sees them read-only.

import type { SystemSetting } from '../../../data/mockSystemSettingsData';
import { canEditPdfTitle, canEditQueriositySettings, type Viewer } from '../access/access';
import { DEMO_DISTRICTS } from '../access/personas';
import { getPdfSettings, setPdfSettings } from '../service/distributionService';
import { getQueriositySettings } from '../service/queryReportsService';
import { saveQueriositySetting } from '../service/reportsService';
import { usePrototypeStore } from '../store/prototypeStore';

export const QR_TITLE_ID = 'qr-pdf-title';
export const QR_SUBTITLE_ID = 'qr-pdf-subtitle';

export const QUERIOSITY_ROWS = [
  { id: 'qr-queriosity-show', key: 'show_queriosity' as const, name: 'Show Queriosity', code: 'show_queriosity', description: "Shows Queriosity, the full query builder, in Insights for the district. Off by default. Turning it off hides Queriosity; nothing saved is deleted." },
  { id: 'qr-queriosity-chart', key: 'chart_view' as const, name: 'Chart view', code: 'chart_view', description: 'Shows the Chart tab and saved chart views in Queriosity. Off by default. Turning it off hides the charts; saved views are kept.' },
  { id: 'qr-queriosity-pivot', key: 'pivot_view' as const, name: 'Pivot view', code: 'pivot_view', description: 'Shows the Pivot tab and saved pivot views in Queriosity. Off by default. Turning it off hides the pivots; saved views are kept.' },
];

export const isQrSetting = (s: Pick<SystemSetting, 'settingId'>) => s.settingId === QR_TITLE_ID || s.settingId === QR_SUBTITLE_ID || s.settingId.startsWith('qr-queriosity-');

/** The Queriosity module: three switches for the district shown in the prototype bar, editable by CyberSoft roles only. */
async function queriosityRows(viewer: Viewer): Promise<SystemSetting[]> {
  const all = await getQueriositySettings();
  const mine = all.find((r) => r.region_id === viewer.regionId);
  const district = DEMO_DISTRICTS.find((d) => d.regionId === viewer.regionId)?.name ?? 'the district';
  return QUERIOSITY_ROWS.map((r) => ({
    settingId: r.id, settingName: r.name, settingCode: r.code, module: 'Queriosity', scope: 'District' as const, valueType: 'Boolean' as const,
    defaultValue: false, currentValue: mine?.[r.key] ?? false, editable: canEditQueriositySettings(viewer),
    description: `${r.description} (${district}.) CyberSoft roles change it.`,
    lastUpdatedBy: mine?.updated_by ? `User ${mine.updated_by}` : '—', lastUpdatedAt: mine?.updated_on ?? '2026-12-09T00:00:00Z',
  }));
}

export async function getQrSettingRows(viewer: Viewer): Promise<SystemSetting[]> {
  const [pdf, q] = await Promise.all([pdfRows(viewer), queriosityRows(viewer).catch(() => [])]);
  return [...pdf, ...q];
}

async function pdfRows(viewer: Viewer): Promise<SystemSetting[]> {
  const p = await getPdfSettings(viewer);
  const editable = canEditPdfTitle(viewer);
  const district = DEMO_DISTRICTS.find((d) => d.regionId === viewer.regionId)?.name ?? 'the district';
  const common = {
    module: 'Reports', scope: 'District' as const, valueType: 'String' as const, editable, allowEmpty: true,
    lastUpdatedBy: p.updatedBy ?? '—', lastUpdatedAt: p.updatedOn ?? '2026-12-09T00:00:00Z',
  };
  return [
    {
      ...common, settingId: QR_TITLE_ID, settingName: 'PDF Report Title', settingCode: 'qr_pdf_report_title', defaultValue: district, currentValue: p.title,
      description: `The title at the top of every Query Report PDF for ${district}, usually the district's name. Blank uses the district's name. District administrators set it.`,
    },
    {
      ...common, settingId: QR_SUBTITLE_ID, settingName: 'PDF Report Subtitle', settingCode: 'qr_pdf_report_subtitle', defaultValue: '', currentValue: p.subtitle,
      description: `The line under the title of every Query Report PDF for ${district}, for example the department. District administrators set it.`,
    },
  ];
}

/** Saves one of the two rows (the database function keeps the other value) and returns the refreshed row. */
export async function saveQrSetting(viewer: Viewer, setting: SystemSetting, value: unknown): Promise<SystemSetting> {
  const q = QUERIOSITY_ROWS.find((r) => r.id === setting.settingId);
  if (q) {
    await saveQueriositySetting(viewer, viewer.regionId, q.key, value === true);
    // The prototype bar and the Insights nav read the same table; refresh them.
    await usePrototypeStore.getState().loadQueriosity();
    return (await getQrSettingRows(viewer)).find((r) => r.settingId === setting.settingId)!;
  }
  const current = await getPdfSettings(viewer);
  const text = String(value ?? '');
  await setPdfSettings(viewer, setting.settingId === QR_TITLE_ID ? text : current.title, setting.settingId === QR_SUBTITLE_ID ? text : current.subtitle);
  const rows = await getQrSettingRows(viewer);
  return rows.find((r) => r.settingId === setting.settingId)!;
}
