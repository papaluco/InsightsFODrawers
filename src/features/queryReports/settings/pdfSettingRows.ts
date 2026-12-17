// Settings → System Settings → Reports: "PDF report title" and "PDF report subtitle" (plan 2.2, brief A7). They are shown in the
// existing System Settings grid as two extra rows under the Reports module, per district. Their values live in
// qr_app.pdf_template_value, not in the grid's mock data, so no existing setting changes. District admins edit them (District
// IT in the prototype, plan 9.2); everyone else sees them read-only.

import type { SystemSetting } from '../../../data/mockSystemSettingsData';
import { canEditPdfTitle, type Viewer } from '../access/access';
import { DEMO_DISTRICTS } from '../access/personas';
import { getPdfSettings, setPdfSettings } from '../service/distributionService';

export const QR_TITLE_ID = 'qr-pdf-title';
export const QR_SUBTITLE_ID = 'qr-pdf-subtitle';

export const isQrSetting = (s: Pick<SystemSetting, 'settingId'>) => s.settingId === QR_TITLE_ID || s.settingId === QR_SUBTITLE_ID;

export async function getQrSettingRows(viewer: Viewer): Promise<SystemSetting[]> {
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
  const current = await getPdfSettings(viewer);
  const text = String(value ?? '');
  await setPdfSettings(viewer, setting.settingId === QR_TITLE_ID ? text : current.title, setting.settingId === QR_SUBTITLE_ID ? text : current.subtitle);
  const rows = await getQrSettingRows(viewer);
  return rows.find((r) => r.settingId === setting.settingId)!;
}
