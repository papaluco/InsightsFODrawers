// View Details (UI-04, NXT-78509): read-only summary so nobody has to open Edit to see what is configured.
import { Children, useState, type ReactNode } from 'react';
import { ClipboardList, FileText, History } from 'lucide-react';
import { ExportMenu } from '../../../../components/Downloading/ExportMenu/ExportMenu';
import { buildDetails } from '../../domain/details';
import type { OnboardingRecord } from '../../domain/types';
import { canViewAudit, canViewChecklist } from '../../domain/access';
import { getDistrict, moduleName } from '../../services/catalog';
import { usePersona } from '../../services/onboardingStore';
import { Drawer, Field, IconButton, Notice, SectionCard, StatusChip } from '../ui/primitives';
import { btnSecondary } from '../ui/styles';
import { useOnboardingToast } from '../ui/toastContext';

/** One labelled progress bar with optional small notes underneath. */
function ProgressRow({ label, done, total, tone, children }: { label: string; done: number; total: number; tone: string; children?: ReactNode }) {
  const notes = Children.toArray(children).filter(Boolean);
  return (
    <div className="text-sm">
      <div className="flex justify-between"><span className="text-gray-700">{label}</span><span className="font-semibold text-gray-900">{total === 0 ? '—' : `${done} of ${total}`}</span></div>
      <div className="mt-1 h-1.5 rounded bg-gray-100"><div className={`h-1.5 rounded ${tone}`} style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
      {notes.length > 0 && <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-gray-500">{notes}</div>}
    </div>
  );
}

/** The PDF row inside the shared download menu, styled like the other export rows. */
function PdfMenuItem({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return (
    <div onClick={busy ? undefined : onClick} className={`flex items-center px-4 py-3 text-sm transition-colors ${busy ? 'cursor-not-allowed bg-slate-50 text-slate-400' : 'cursor-pointer text-slate-700 hover:bg-indigo-50'}`}>
      <FileText size={18} className={`mr-3 ${busy ? 'text-slate-300' : 'text-indigo-500'}`} />
      <div className="flex flex-col text-left">
        <span className="font-medium whitespace-nowrap text-slate-700">{busy ? 'Generating...' : 'Configuration details (.pdf)'}</span>
        <span className="text-[10px] text-slate-400">Download a PDF of this summary</span>
      </div>
    </div>
  );
}

export function DetailsDrawer({
  record,
  onClose,
  onOpenAudit,
  onOpenChecklist,
}: {
  record: OnboardingRecord;
  onClose: () => void;
  onOpenAudit: () => void;
  onOpenChecklist: () => void;
}) {
  const persona = usePersona();
  const { showToast } = useOnboardingToast();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const model = buildDetails(record, getDistrict(record.districtId), moduleName);
  const audit = canViewAudit(persona);
  const checklist = canViewChecklist(persona, record);

  const exportPdf = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const { exportDetailsPdf } = await import('./exportDetailsPdf');
      await exportDetailsPdf(model, `onboarding-${record.districtName.replace(/\W+/g, '-').toLowerCase()}.pdf`);
      showToast('PDF exported.', 'success');
    } catch {
      setExportError('The PDF could not be generated. Try again.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Drawer
      title="Onboarding Configuration Details"
      subtitle={record.districtName}
      width="max-w-xl"
      onClose={onClose}
      headerActions={
        <>
          <ExportMenu title="Download">
            <PdfMenuItem busy={exporting} onClick={exportPdf} />
          </ExportMenu>
          <IconButton label="Audit History" icon={<History size={20} />} onClick={onOpenAudit} disabled={!audit.allowed} disabledReason={audit.reason} />
          <IconButton label="Open Checklist" icon={<ClipboardList size={20} />} onClick={onOpenChecklist} disabled={!checklist.allowed} disabledReason={checklist.reason} />
        </>
      }
      footer={<button className={btnSecondary} onClick={onClose}>Close</button>}
    >
      <div className="space-y-4">
        {exportError && <Notice tone="red">{exportError}</Notice>}
        {model.cancellation && (
          <Notice tone="red">Cancelled {model.cancellation.at} by {model.cancellation.by}. Reason: {model.cancellation.reason}</Notice>
        )}
        <SectionCard title="Configuration">
          <div className="grid grid-cols-2 gap-4">
            {model.summary.map(([k, v]) => <Field key={k} label={k} value={k === 'Status' ? <StatusChip status={v} /> : v} />)}
          </div>
        </SectionCard>
        <SectionCard title="Selected modules">
          {model.modules.length === 0 ? <p className="text-sm text-gray-500">No modules are associated with this configuration.</p> : (
            <ul className="list-disc pl-5 text-sm text-gray-800">{model.modules.map((m) => <li key={m}>{m}</li>)}</ul>
          )}
          {model.warnings.map((w) => <div key={w} className="mt-2"><Notice>{w}</Notice></div>)}
        </SectionCard>
        <SectionCard title="Progress" subtitle="Where this implementation stands, task by task.">
          <div className="space-y-3">
            <ProgressRow label="Checklist answers approved" done={model.progress.checklist.approved} total={model.progress.checklist.total} tone="bg-emerald-500">
              {model.progress.checklist.pending > 0 && <span className="text-amber-700">{model.progress.checklist.pending} waiting for review</span>}
              {model.progress.checklist.returned > 0 && <span className="text-red-700">{model.progress.checklist.returned} returned</span>}
              {model.progress.checklist.notAnswered + model.progress.checklist.draft > 0 && <span>{model.progress.checklist.notAnswered + model.progress.checklist.draft} not submitted</span>}
            </ProgressRow>
            <ProgressRow label="Settings applied" done={model.progress.settings.completed} total={model.progress.settings.total} tone="bg-blue-500">
              {model.progress.settings.pending > 0 && <span>{model.progress.settings.pending} to apply</span>}
              {model.progress.settings.failed > 0 && <span className="text-red-700">{model.progress.settings.failed} failed</span>}
            </ProgressRow>
            <ProgressRow label="Manual tasks done" done={model.progress.manual.completed} total={model.progress.manual.total} tone="bg-amber-500" />
            <ProgressRow label="Imports configured" done={model.progress.imports.configured} total={model.progress.imports.required} tone="bg-emerald-500" />
            <ProgressRow label="Imports verified" done={model.progress.imports.verified} total={model.progress.imports.required} tone="bg-emerald-600">
              {model.progress.imports.failed > 0 && <span className="text-red-700">{model.progress.imports.failed} failed run(s)</span>}
            </ProgressRow>
          </div>
        </SectionCard>
        <SectionCard title="Phases">
          <div className="grid grid-cols-3 gap-4">
            {model.phases.map(([k, v]) => <Field key={k} label={k} value={<StatusChip status={v} />} />)}
          </div>
        </SectionCard>
        <SectionCard title="Settings configured" subtitle="Simulated. Nothing is written to a real system.">
          {model.appliedSettings.length === 0 && model.manualTasks.length === 0 ? (
            <p className="text-sm text-gray-500">Nothing yet. Settings appear after the checklist is approved.</p>
          ) : (
            <div className="space-y-2 text-sm">
              {model.appliedSettings.map((o, i) => (
                <div key={i} className="flex items-start justify-between gap-3 border-b border-gray-100 pb-2">
                  <div>
                    <p className="font-semibold text-gray-800">{o.target}{o.site !== '—' && <span className="font-normal text-gray-500"> · {o.site}</span>}</p>
                    <p className="text-xs text-gray-500">{o.system} · {o.value}</p>
                  </div>
                  <StatusChip status={o.status} />
                </div>
              ))}
              {model.manualTasks.map((t, i) => (
                <div key={i} className="flex items-start justify-between gap-3 border-b border-gray-100 pb-2">
                  <p className="text-gray-800">Manual: {t.title}</p>
                  <StatusChip status={t.status} />
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </Drawer>
  );
}
