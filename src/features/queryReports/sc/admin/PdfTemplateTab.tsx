// A7. PDF template (brief): one CyberSoft template, as in Custom Reports and Power BI. The Platform team edits the header and footer
// layout (one HTML template with placeholders); districts fill in their own Title and Subtitle in Settings → System Settings →
// Reports (not here). The preview renders a sample page with a district's values. The PII notice is added automatically whenever an
// export has PII, so the footer must keep {{PIINotice}}.

import { useEffect, useState } from 'react';
import { useToast } from '../../../../components/Common/toastContext';
import { demoNow } from '../../engine/demoClock';
import { formatDateTimeUS } from '../../engine/dateFormat';
import { PDF_PLACEHOLDERS, renderPdfChrome } from '../../engine/pdfTemplate';
import { getPdfOverview, savePdfTemplate } from '../../service/adminService';
import { useViewer } from '../../store/prototypeStore';
import { ScSelect } from '../ui/ScForm';
import { ScButton } from '../ui/ScUi';
import { ErrorNote, Loading, Panel, useLoad, when } from './adminUi';

export function PdfTemplateTab() {
  const viewer = useViewer();
  const { showToast } = useToast();
  const q = useLoad(() => getPdfOverview(viewer), [viewer.persona.id]);
  const [html, setHtml] = useState('');
  const [region, setRegion] = useState<number | null>(null);
  const [pii, setPii] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (q.data) { setHtml(q.data.html); setRegion((r) => r ?? q.data!.districts[0]?.regionId ?? null); } }, [q.data]);

  if (q.error) return <ErrorNote message={q.error} />;
  if (q.loading && !q.data) return <Loading />;
  const o = q.data!;
  const district = o.districts.find((d) => d.regionId === region) ?? o.districts[0];
  const chrome = renderPdfChrome(html, {
    title: district?.title || district?.name || 'District name', subtitle: district?.subtitle ?? '', reportName: 'Import runs by vendor (last week)',
    parametersUsed: 'Run dates: Last week (11/30/2026 – 12/06/2026)', runDateTime: formatDateTimeUS(demoNow(), 'America/Chicago'), containsPii: pii, studentPii: false,
  });
  const dirty = html !== o.html;

  const save = async () => {
    setBusy(true);
    setError(null);
    try { await savePdfTemplate(viewer, html); showToast('PDF layout saved. Every district\'s next PDF uses it.', 'success'); q.reload(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const insert = (name: string) => setHtml((h) => `${h}{{${name}}}`);

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Panel title="Header and footer layout" actions={<ScButton onClick={() => void save()} disabled={busy || !dirty}>Save</ScButton>}>
        <div className="space-y-3 px-4 py-4">
          <p className="text-[13px] text-gray-700">One HTML template with placeholders. Last saved {when(o.updatedOn)}.</p>
          <label className="block">
            <span className="mb-1 block text-[13px] font-semibold text-gray-900">Layout</span>
            <textarea value={html} onChange={(e) => { setHtml(e.target.value); setError(null); }} spellCheck={false} aria-invalid={!!error}
              className="min-h-[200px] w-full rounded border border-gray-300 p-3 font-mono text-[12.5px] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary" />
          </label>
          {error && <p role="alert" className="text-[13px] text-red-700">{error}</p>}
          <div>
            <p className="mb-1 text-[13px] font-semibold text-gray-900">Placeholders (click to add)</p>
            <div className="flex flex-wrap gap-2">{PDF_PLACEHOLDERS.map((p) => <button key={p} type="button" onClick={() => insert(p)} className="rounded border border-gray-300 bg-white px-2 py-1 font-mono text-[12px] hover:border-primary hover:text-primary">{`{{${p}}}`}</button>)}</div>
          </div>
          <p className="text-[12px] text-gray-600">Title and Subtitle are set by each district in Settings → System Settings → Reports. The PII notice prints automatically whenever an export has PII.</p>
        </div>
      </Panel>
      <Panel title="Preview">
        <div className="space-y-4 px-4 py-4">
          <div className="grid grid-cols-2 gap-4">
            <ScSelect label="District's values" value={region ?? ''} onChange={(e) => setRegion(Number(e.target.value))}>{o.districts.map((d) => <option key={d.regionId} value={d.regionId}>{d.name}</option>)}</ScSelect>
            <ScSelect label="Export contains PII" value={pii ? 'yes' : 'no'} onChange={(e) => setPii(e.target.value === 'yes')}><option value="yes">Yes</option><option value="no">No</option></ScSelect>
          </div>
          <article aria-label="Sample PDF page" className="mx-auto flex min-h-[420px] w-full max-w-[460px] flex-col bg-white p-6 text-[11px] text-gray-900 shadow-lg ring-1 ring-gray-200">
            <header className="border-b border-gray-300 pb-2">
              {chrome.header.map((l, i) => <p key={i} className={l.role === 'title' ? 'text-[17px] font-bold' : l.role === 'subtitle' ? 'text-[12px] text-gray-600' : 'text-[10.5px] text-gray-600'}>{l.text}</p>)}
            </header>
            <div className="flex-1 py-3 text-gray-500">
              <div className="h-4 w-full bg-gray-100" /><div className="mt-2 h-3 w-5/6 bg-gray-50" /><div className="mt-2 h-3 w-4/6 bg-gray-50" /><div className="mt-2 h-3 w-5/6 bg-gray-50" />
            </div>
            <footer className="flex items-end justify-between border-t border-gray-300 pt-2 text-[10px] text-gray-600">
              <div>{chrome.footer.filter((l) => !l.text.includes('{{Page}}')).map((l, i) => <p key={i}>{l.text}</p>)}</div>
              <p>{(chrome.footer.find((l) => l.text.includes('{{Page}}'))?.text ?? 'Page {{Page}} of {{PageCount}}').replace('{{Page}}', '1').replace('{{PageCount}}', '3')}</p>
            </footer>
          </article>
        </div>
      </Panel>
    </div>
  );
}
