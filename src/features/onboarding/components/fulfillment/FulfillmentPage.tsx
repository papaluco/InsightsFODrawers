// Fulfillment (UI-10 + UI-11, merged): Automated and Manual tabs. Spec: NXT-78524..78528.
// Approval does not apply anything. Customer Support clicks Apply Configuration; results are per operation;
// Retry reruns only Failed operations. ALL operations are simulated; nothing is written to a real system.
import { Fragment, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, History } from 'lucide-react';
import { canApplyConfiguration, canViewAudit, isInternal } from '../../domain/access';
import { countOps, GROUP_LABEL } from '../../domain/fulfillment';
import { checklistCounts, checklistStatus } from '../../domain/checklist';
import { configurationState } from '../../domain/lifecycle';
import { indexById } from '../../domain/questionEngine';
import type { FulfillmentGroup, FulfillmentOp } from '../../domain/types';
import { onboardingPath } from '../../routes';
import { useOnboardingStore, usePersona, useQuestionDefs, useRecord } from '../../services/onboardingStore';
import { AuditHistoryDrawer } from '../audit/AuditHistoryDrawer';
import { InternalInfo } from '../checklist/InternalInfo';
import { ConfirmDialog, EmptyState, IconButton, Notice, Pill, SectionCard, StatusChip, Tabs } from '../ui/primitives';
import { btnPrimary, btnSecondary } from '../ui/styles';
import { formatDateTime } from '../ui/format';
import { useOnboardingToast } from '../ui/toastContext';

const GROUP_ORDER: FulfillmentGroup[] = ['SystemSettings', 'Site', 'FamilyHub', 'ProgramOther'];

export function FulfillmentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const persona = usePersona();
  const record = useRecord(id);
  const defs = useQuestionDefs();
  const store = useOnboardingStore();
  const failIds = useOnboardingStore((s) => s.failIds);
  const { showToast } = useOnboardingToast();
  const byId = useMemo(() => indexById(defs), [defs]);

  const [tab, setTab] = useState<'auto' | 'manual'>('auto');
  const [applying, setApplying] = useState(false);
  const [confirm, setConfirm] = useState<'apply' | 'retry' | null>(null);
  const [showAudit, setShowAudit] = useState(false);
  const [openRow, setOpenRow] = useState<string | null>(null);

  if (!record) return <Notice tone="red">That onboarding record was not found.</Notice>;
  if (!isInternal(persona)) return <Notice tone="red">Fulfillment is limited to Customer Support.</Notice>;

  const { ops, manualTasks } = record.fulfillment;
  const counts = countOps(ops, manualTasks);
  const state = configurationState(record);
  const applyCheck = canApplyConfiguration(persona, record);
  // Review is per answer: anything can be applied as soon as at least one answer is approved.
  const approved = checklistCounts(record).approved > 0;
  const pending = ops.filter((o) => o.status === 'Pending').length;
  const failed = ops.filter((o) => o.status === 'Failed').length;
  const auditCheck = canViewAudit(persona);
  const complete = !!record.fulfillment.completedAt;

  const run = (retryOnly: boolean) => {
    setConfirm(null);
    setApplying(true);
    // Short delay so the "Applying…" state is visible; the work itself is instant and simulated.
    setTimeout(() => {
      const r = store.applyConfiguration(record.id, retryOnly);
      setApplying(false);
      if (!r.ok) return showToast(r.error, 'error');
      const after = useOnboardingStore.getState().records.find((x) => x.id === record.id)!;
      const nowFailed = after.fulfillment.ops.filter((o) => o.status === 'Failed').length;
      showToast(nowFailed ? `Applied with ${nowFailed} failure(s). Successful operations were kept; retry only the failed ones.` : 'All operations completed (simulated).', nowFailed ? 'error' : 'success');
    }, 700);
  };

  const completeConfig = () => {
    const r = store.completeConfiguration(record.id);
    showToast(r.ok ? 'Configuration marked complete. This is not overall onboarding completion.' : r.error, r.ok ? 'success' : 'error');
  };

  const grouped = GROUP_ORDER.map((g) => ({ group: g, ops: ops.filter((o) => o.group === g) })).filter((x) => x.ops.length > 0);

  const opRow = (o: FulfillmentOp) => {
    const def = byId[o.questionIds[0]];
    const open = openRow === o.id;
    return (
      <Fragment key={o.id}>
        <tr className="align-top">
          <td className="px-3 py-2 text-sm text-gray-800">
            {def?.text}
            {o.questionIds.length > 1 && <span className="block text-xs text-gray-500">Combines {o.questionIds.join(' + ')} into one write</span>}
            {o.flag && <span className="mt-1 block"><Pill tone="amber">{o.flag}</Pill></span>}
          </td>
          <td className="px-3 py-2 text-sm text-gray-800">{o.displayValue}</td>
          <td className="px-3 py-2 text-sm text-gray-600">{o.system}</td>
          <td className="px-3 py-2 text-xs text-gray-600 break-words max-w-[16rem]">{o.target}</td>
          <td className="px-3 py-2 text-sm text-gray-600">{o.siteName ?? 'District'}</td>
          <td className="px-3 py-2"><StatusChip status={o.status} /></td>
          <td className="px-3 py-2 text-xs text-gray-500">{formatDateTime(o.lastAttemptAt)}{o.attempts > 1 && ` (${o.attempts} attempts)`}</td>
          <td className="px-3 py-2 text-right text-xs">
            {o.status !== 'Completed' && approved && !complete && (
              <label className="mr-3 inline-flex items-center gap-1 text-gray-500" title="Demo control: force this operation to fail on the next Apply or Retry">
                <input type="checkbox" checked={failIds.includes(o.id)} onChange={() => store.toggleFailId(o.id)} /> fail next
              </label>
            )}
            {(o.response || o.error) && (
              <button className="font-semibold text-primary hover:underline" onClick={() => setOpenRow(open ? null : o.id)}>{open ? 'Hide' : 'Details'}</button>
            )}
          </td>
        </tr>
        {open && (
          <tr>
            <td colSpan={8} className="bg-gray-50 px-3 py-2">
              {o.error && <p className="mb-1 text-xs font-semibold text-red-700">{o.error}</p>}
              <pre className="overflow-x-auto text-[11px] text-gray-600">{o.response ? JSON.stringify(JSON.parse(o.response), null, 2) : ''}</pre>
              {def && <InternalInfo def={def} />}
            </td>
          </tr>
        )}
      </Fragment>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => navigate(onboardingPath.home())} className="inline-flex items-center gap-1 text-sm font-semibold text-gray-500 hover:text-gray-800">
          <ArrowLeft size={14} /> Back
        </button>
        <IconButton label="Audit History" icon={<History size={20} />} disabled={!auditCheck.allowed} disabledReason={auditCheck.reason} onClick={() => setShowAudit(true)} />
      </div>

      <header className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Fulfillment</h1>
            <p className="mt-1 text-sm text-gray-600">{record.districtName} · Lead Implementer {record.leadImplementerName}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-gray-700">
              Checklist <StatusChip status={checklistStatus(record)} /> Configuration <StatusChip status={state.phase} />
              <span className="text-xs text-gray-500">{checklistCounts(record).approved} of {checklistCounts(record).total} answers approved</span>
            </div>
          </div>
          <div className="flex gap-6 text-center">
            {([['Pending', counts.pending], ['Completed', counts.completed], ['Failed', counts.failed]] as const).map(([k, v]) => (
              <div key={k}><p className="text-2xl font-bold text-gray-900">{v}</p><p className="text-xs text-gray-500">{k}</p></div>
            ))}
          </div>
        </div>
      </header>

      {!approved && (
        <Notice tone="blue">
          Nothing to apply yet. Approve at least one checklist answer first. <Link className="font-semibold underline" to={onboardingPath.checklist(record.id)}>Open the checklist</Link>
        </Notice>
      )}
      {record.checklist.needsReReview && <Notice>Modules changed after approval. Nothing was reapplied. Review the checklist before continuing.</Notice>}
      <Notice tone="blue">Everything on this page is simulated. No real system is changed. Adapters build the real request and stop before the write.</Notice>

      <div className="flex flex-wrap items-center gap-2">
        <button className={btnPrimary} disabled={!applyCheck.allowed || pending === 0 || applying || complete} title={!applyCheck.allowed ? applyCheck.reason : pending === 0 ? 'There are no pending operations.' : undefined} onClick={() => setConfirm('apply')}>
          {applying ? 'Applying…' : 'Apply Configuration'}
        </button>
        <button className={btnSecondary} disabled={!applyCheck.allowed || failed === 0 || applying || complete} title={failed === 0 ? 'There are no failed operations.' : undefined} onClick={() => setConfirm('retry')}>
          Retry failed ({failed})
        </button>
        <button className={btnSecondary} disabled={!applyCheck.allowed || state.blockers.length > 0 || complete} title={complete ? 'Configuration is already complete.' : state.blockers.length ? `${state.blockers.length} item(s) are not complete.` : undefined} onClick={completeConfig}>
          Complete Configuration
        </button>
        {complete && <Pill tone="green">Configuration complete {formatDateTime(record.fulfillment.completedAt)}</Pill>}
      </div>

      {approved && !complete && state.blockers.length > 0 && (
        <details className="text-sm text-gray-600">
          <summary className="cursor-pointer font-semibold">Outstanding before configuration can be completed ({state.blockers.length})</summary>
          <ul className="mt-1 list-disc pl-5">{state.blockers.map((b) => <li key={b}>{b}</li>)}</ul>
        </details>
      )}

      <Tabs tabs={[{ id: 'auto', label: 'Automated', badge: String(ops.length) }, { id: 'manual', label: 'Manual', badge: String(manualTasks.length) }]} active={tab} onChange={setTab} />

      {tab === 'auto' ? (
        ops.length === 0 ? (
          <SectionCard><EmptyState title={approved ? 'No automated operations apply to this district.' : 'Not available yet'} hint={approved ? 'Informational and hidden answers do not create writes.' : 'Settings are queued as checklist answers are approved.'} /></SectionCard>
        ) : (
          grouped.map(({ group, ops: list }) => (
            <SectionCard key={group} title={GROUP_LABEL[group]} subtitle={`${list.filter((o) => o.status === 'Completed').length} of ${list.length} completed`}>
              <div className="-m-5 overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-100">
                  <thead className="bg-white border-b border-gray-200 text-left text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    <tr>{['Question / setting', 'Approved value', 'Destination', 'Code / field', 'Site or scope', 'Status', 'Last attempt', ''].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-100">{list.map(opRow)}</tbody>
                </table>
              </div>
            </SectionCard>
          ))
        )
      ) : manualTasks.length === 0 ? (
        <SectionCard><EmptyState title={approved ? 'No manual configuration tasks required' : 'Not available yet'} hint={approved ? undefined : 'Tasks are listed as checklist answers are approved.'} /></SectionCard>
      ) : (
        <SectionCard>
          <div className="-m-5 overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-white border-b border-gray-200 text-left text-[11px] font-bold uppercase tracking-wider text-gray-400">
                <tr>{['Task', 'Approved response', 'Destination', 'Status', 'Completed by', 'Completed', ''].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-100">
                {manualTasks.map((t) => {
                  const def = byId[t.questionId];
                  return (
                    <tr key={t.id} className="align-top">
                      <td className="px-3 py-2 text-sm text-gray-800">{t.title}{def && <InternalInfo def={def} />}</td>
                      <td className="px-3 py-2 text-sm text-gray-700 max-w-xs">{t.response}</td>
                      <td className="px-3 py-2 text-sm text-gray-600">
                        {t.destination}
                        {t.link && <a className="mt-1 flex items-center gap-1 text-xs font-semibold text-primary hover:underline" href={t.link} target="_blank" rel="noreferrer">Open configuration <ExternalLink size={12} /></a>}
                        <span className="block text-[11px] text-gray-400">Opening it does not complete the task.</span>
                      </td>
                      <td className="px-3 py-2"><StatusChip status={t.status} /></td>
                      <td className="px-3 py-2 text-sm text-gray-600">{t.completedBy ?? '—'}</td>
                      <td className="px-3 py-2 text-xs text-gray-500">{formatDateTime(t.completedAt)}</td>
                      <td className="px-3 py-2 text-right">
                        <button className={btnSecondary} disabled={!applyCheck.allowed || t.status === 'Completed' || complete} title={applyCheck.reason} onClick={() => { const r = store.completeManualTask(record.id, t.id); showToast(r.ok ? 'Task marked complete.' : r.error, r.ok ? 'success' : 'error'); }}>
                          Mark Complete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm === 'apply' ? 'Apply Configuration' : 'Retry failed operations'}
          confirmLabel={confirm === 'apply' ? 'Apply' : 'Retry'}
          onConfirm={() => run(confirm === 'retry')}
          onClose={() => setConfirm(null)}
        >
          <p>
            {confirm === 'apply' ? `This will run ${pending} pending operation(s) for ${record.districtName}.` : `This will retry ${failed} failed operation(s). Operations that already succeeded will not be applied again.`}
          </p>
          {failIds.length > 0 && <p className="text-amber-700">Demo control: {failIds.length} operation(s) are set to fail on this attempt.</p>}
          <p className="text-xs text-gray-500">Simulated: no real system is changed.</p>
        </ConfirmDialog>
      )}
      {showAudit && <AuditHistoryDrawer recordId={record.id} entityName={record.districtName} scopes={['Fulfillment']} onClose={() => setShowAudit(false)} />}
    </div>
  );
}
