// Print tab (brief screen 3, decision 65): the PDF layout. Group by, subtotals per group, a page break per group, portrait or
// landscape, and a page preview with the district's header and footer. "Download PDF" saves what the preview shows.

import { useMemo, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import type { ExportTable } from '../../engine/files';
import { PDF_ROW_CAP } from '../../engine/files';
import { piiNoticeFor, STUDENT_PII_NOTICE, PII_NOTICE, type PdfChrome } from '../../engine/pdfTemplate';
import { buildPrintLayout, columnWidths, groupableColumns, type PrintOptions } from '../../engine/printLayout';
import type { ColumnFormat } from '../../engine/visual';
import { ScCheckbox, ScRadioGroup, ScSelect } from '../ui/ScForm';
import { ScButton } from '../ui/ScUi';

interface Props {
  table: ExportTable | null;
  formats: Record<string, ColumnFormat | undefined>;
  timeZone: string;
  chrome: PdfChrome;
  options: PrintOptions;
  onOptions: (o: PrintOptions) => void;
  onDownload: () => Promise<void>;
  containsPii: boolean;
  /** A PII column is student data: the footer notice says "student PII". */
  studentPii?: boolean;
}

/** Rows drawn in the on-screen preview (the PDF has them all, up to its cap). */
const PREVIEW_ROWS = 120;
/** The preview is the Letter page (612 pt wide, 8.5 pt text, 32 pt margins) drawn at this scale, so lines break where the PDF's do (Prompt 3b item 22). */
const PREVIEW_SCALE = 1.2;
const PAGE_W = 612 * PREVIEW_SCALE;

export function PrintPanel({ table, formats, timeZone, chrome, options, onOptions, onDownload, containsPii, studentPii }: Props) {
  const [busy, setBusy] = useState(false);
  const layout = useMemo(() => (table ? buildPrintLayout(table, options, formats, timeZone) : null), [table, options, formats, timeZone]);
  const groupable = table ? groupableColumns(table) : [];
  const set = (p: Partial<PrintOptions>) => onOptions({ ...options, ...p });

  if (!table || !layout) {
    return (
      <div className="px-4 py-14 text-center">
        <p className="text-[16px] font-semibold text-gray-900">Run the report to see the print layout</p>
        <p className="mx-auto mt-1 max-w-md text-[14px] text-gray-600">The Print tab lays the results out as the PDF: grouped under headings, with subtotals and page breaks, under your district's header and footer.</p>
      </div>
    );
  }

  let shownRows = 0;
  const widths = columnWidths(layout);
  const landscape = options.orientation === 'landscape';
  const capped = table.text.length > PDF_ROW_CAP;

  return (
    <div className="grid gap-6 p-4 lg:grid-cols-[280px_1fr]">
      <div className="space-y-6">
        <ScSelect label="Group by" value={options.groupBy ?? ''} onChange={(e) => set({ groupBy: e.target.value || null, ...(e.target.value ? {} : { pageBreak: false }) })}>
          <option value="">No grouping</option>
          {groupable.map((c) => <option key={c} value={c}>{c}</option>)}
        </ScSelect>
        <div className="space-y-3">
          <ScCheckbox label="Subtotals for each group" checked={options.subtotals} onChange={(v) => set({ subtotals: v })} />
          <ScCheckbox label="Start each group on a new page" checked={options.pageBreak} disabled={!options.groupBy} onChange={(v) => set({ pageBreak: v })} />
        </div>
        <ScRadioGroup legend="Page" value={options.orientation} options={[{ value: 'portrait' as const, label: 'Portrait' }, { value: 'landscape' as const, label: 'Landscape' }]} onChange={(v) => set({ orientation: v })} />
        <div className="space-y-2">
          <ScButton onClick={() => { setBusy(true); void onDownload().finally(() => setBusy(false)); }} disabled={busy}>
            {busy ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Download size={14} aria-hidden />} {busy ? 'Preparing…' : 'Download PDF'}
          </ScButton>
          {capped && <p className="text-[12px] text-amber-900">The PDF stops at {PDF_ROW_CAP.toLocaleString()} of {table.text.length.toLocaleString()} rows. Export CSV or Excel for everything.</p>}
        </div>
      </div>

      <div className="min-w-0 overflow-auto rounded bg-gray-200/70 p-4">
        <article
          aria-label="Print preview"
          className="mx-auto flex flex-col bg-white text-gray-900 shadow-lg"
          style={{ width: landscape ? PAGE_W * 11 / 8.5 : PAGE_W, minHeight: landscape ? PAGE_W : PAGE_W * 11 / 8.5, padding: PREVIEW_SCALE * 32 }}
        >
          <header className="border-b border-gray-300 pb-2">
            {chrome.header.map((l, i) => (
              <p key={i} className={l.role === 'title' ? 'text-[18px] font-bold' : l.role === 'subtitle' ? 'text-[13px] text-gray-600' : 'mt-0.5 text-[11px] text-gray-600'}>{l.text}</p>
            ))}
          </header>
          <div className="flex-1 py-3">
            <table className="w-full table-fixed border-collapse" style={{ fontSize: PREVIEW_SCALE * 8.5 }}>
              <colgroup>{widths.map((w, i) => <col key={i} style={{ width: `${w * 100}%` }} />)}</colgroup>
              <thead>
                <tr className="bg-gray-100 text-left font-bold">
                  {layout.columns.map((c) => <th key={c.name} className={`px-[5px] py-1 ${c.numeric ? 'text-right' : ''}`}>{c.name}</th>)}
                </tr>
              </thead>
              {layout.groups.map((g, gi) => {
                const rows = g.rows.slice(0, Math.max(0, PREVIEW_ROWS - shownRows));
                shownRows += rows.length;
                return (
                  <tbody key={gi} className={layout.pageBreak && gi > 0 ? 'border-t-4 border-dashed border-gray-300' : ''}>
                    {layout.groupColumn && (
                      <tr><th colSpan={layout.columns.length} className="px-1.5 pb-1 pt-3 text-left text-[12px] font-bold text-primary">{layout.groupColumn}: {g.label}</th></tr>
                    )}
                    {rows.map((r, ri) => (
                      <tr key={ri} className="border-b border-gray-100">
                        {r.map((v, ci) => <td key={ci} className={`px-[5px] py-[4px] ${layout.columns[ci].numeric ? 'text-right tabular-nums' : ''}`}>{v}</td>)}
                      </tr>
                    ))}
                    {g.subtotal && (
                      <tr className="bg-gray-50 font-bold">
                        {g.subtotal.map((v, ci) => <td key={ci} className={`px-[5px] py-[4px] ${layout.columns[ci].numeric ? 'text-right tabular-nums' : ''}`}>{ci === 0 && v === null ? 'Subtotal' : v}</td>)}
                      </tr>
                    )}
                  </tbody>
                );
              })}
              {layout.total && (
                <tfoot>
                  <tr className="border-t border-gray-400 bg-gray-50 font-bold">
                    {layout.total.map((v, ci) => <td key={ci} className={`px-[5px] py-1 ${layout.columns[ci].numeric ? 'text-right tabular-nums' : ''}`}>{ci === 0 && v === null ? 'Total' : v}</td>)}
                  </tr>
                </tfoot>
              )}
            </table>
            {layout.rowCount === 0 && <p className="py-4 text-gray-600">No rows.</p>}
            {layout.rowCount > shownRows && <p className="pt-3 text-gray-600">The preview shows the first {PREVIEW_ROWS} rows. The PDF has them all{capped ? ` (up to ${PDF_ROW_CAP.toLocaleString()})` : ''}.</p>}
          </div>
          <footer className="flex items-end justify-between border-t border-gray-300 pt-2 text-[10px] text-gray-600">
            <div>{chrome.footer.filter((l) => !l.text.includes('{{Page}}')).map((l, i) => <p key={i} className={(l.text === PII_NOTICE || l.text === STUDENT_PII_NOTICE) ? 'font-bold text-gray-900' : ''}>{l.text}</p>)}</div>
            <p>{(chrome.footer.find((l) => l.text.includes('{{Page}}'))?.text ?? 'Page {{Page}} of {{PageCount}}').replace('{{Page}}', '1').replace('{{PageCount}}', '…')}</p>
          </footer>
        </article>
        {containsPii && <p className="mt-3 text-center text-[12px] text-gray-700">This result contains {studentPii ? 'student ' : ''}PII, so the footer prints "{piiNoticeFor(studentPii)}" automatically.</p>}
      </div>
    </div>
  );
}
