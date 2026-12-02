// Import Verification (UI-13; NXT-78532). MOCK DATA. Verified requires successful run evidence and a saved configuration.
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { canEditDataExchange, canViewDataExchange } from '../../domain/access';
import { effectiveVerifyStatus, latestRun, verifyBlocker } from '../../domain/dataExchange';
import { onboardingPath } from '../../routes';
import { useOnboardingStore, usePersona, useRecord } from '../../services/onboardingStore';
import { Field, Notice, Pill, SectionCard, StatusChip } from '../ui/primitives';
import { btnPrimary, btnSecondary } from '../ui/styles';
import { formatDateTime } from '../ui/format';
import { useOnboardingToast } from '../ui/toastContext';

export function VerificationPage() {
  const { id, itemId } = useParams();
  const navigate = useNavigate();
  const persona = usePersona();
  const record = useRecord(id);
  const store = useOnboardingStore();
  const { showToast } = useOnboardingToast();
  const item = record?.dataExchange.items.find((i) => i.id === itemId);

  if (!record || !item) return <Notice tone="red">That requirement was not found.</Notice>;
  const view = canViewDataExchange(persona);
  if (!view.allowed) return <Notice tone="red">{view.reason}</Notice>;
  const edit = canEditDataExchange(persona, record);
  const verify = effectiveVerifyStatus(item);
  const blocker = verifyBlocker(item);
  const run = latestRun(item);
  const done = (r: { ok: boolean; error?: string }, ok: string) => showToast(r.ok ? ok : r.error ?? 'Something went wrong.', r.ok ? 'success' : 'error');
  const back = () => navigate(onboardingPath.dataExchange(record.id));

  return (
    <div className="space-y-4">
      <button type="button" onClick={back} className="inline-flex items-center gap-1 text-sm font-semibold text-gray-500 hover:text-gray-800"><ArrowLeft size={14} /> Back to Data Exchange</button>

      <header className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h1 className="text-2xl font-bold text-gray-900">Import Verification</h1>
        <p className="mt-1 text-sm text-gray-600">{record.districtName} · {item.name} ({item.type})</p>
        <div className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-3">
          <Field label="Configuration" value={<StatusChip status={item.configStatus} />} />
          <Field label="Verification" value={<StatusChip status={verify.status} />} />
          <Field label="Verified by" value={item.verifiedBy ? `${item.verifiedBy}, ${formatDateTime(item.verifiedAt)}` : null} />
        </div>
        {verify.reason && <div className="mt-3"><Notice>{verify.reason}</Notice></div>}
      </header>

      <SectionCard title="Latest execution evidence" subtitle="From existing Data Exchange execution history (simulated).">
        {run ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Field label="Run" value={run.runId} />
            <Field label="Date / time" value={formatDateTime(run.at)} />
            <Field label="Outcome" value={<Pill tone={run.outcome === 'Success' ? 'green' : 'red'}>{run.outcome}</Pill>} />
            <Field label="Details" value={run.details} />
          </div>
        ) : (
          <p className="text-sm text-gray-500">No import run found yet. An import that exists, is enabled or is configured is still Not Verified until it has run successfully.</p>
        )}
        {item.runs.length > 1 && (
          <details className="mt-3 text-sm text-gray-600">
            <summary className="cursor-pointer font-semibold">Run history ({item.runs.length})</summary>
            <ul className="mt-1 list-disc pl-5">{[...item.runs].reverse().map((r) => <li key={r.runId}>{r.runId} · {formatDateTime(r.at)} · {r.outcome}</li>)}</ul>
          </details>
        )}
      </SectionCard>

      <div className="flex flex-wrap items-center gap-2">
        <button className={btnPrimary} disabled={!edit.allowed || !!blocker || verify.status === 'Verified'} title={!edit.allowed ? edit.reason : verify.status === 'Verified' ? 'Already verified.' : blocker ?? undefined} onClick={() => done(store.verifyDxItem(record.id, item.id), 'Marked Verified.')}>
          Mark Verified
        </button>
        {blocker && verify.status !== 'Verified' && <span className="text-sm text-gray-500">{blocker}</span>}
      </div>

      <SectionCard title="Demo controls" subtitle="These stand in for work done in the existing Data Exchange screens, so you can walk through each state.">
        <div className="flex flex-wrap gap-2">
          <button className={btnSecondary} disabled={!edit.allowed} onClick={() => done(store.saveDxConfig(record.id, item.id), item.configStatus === 'Configured' ? 'Configuration saved again. Earlier verification is now out of date.' : 'Configuration saved: now Configured.')}>
            Simulate: save configuration
          </button>
          <button className={btnSecondary} disabled={!edit.allowed} onClick={() => done(store.recordDxRun(record.id, item.id, 'Success'), 'Simulated successful run recorded.')}>Simulate: successful run</button>
          <button className={btnSecondary} disabled={!edit.allowed} onClick={() => done(store.recordDxRun(record.id, item.id, 'Failed'), 'Simulated failed run recorded.')}>Simulate: failed run</button>
        </div>
      </SectionCard>
    </div>
  );
}
