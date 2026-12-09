// Add / Edit Onboarding Configuration (UI-02, UI-03; NXT-78506, NXT-78510). One form, district locked on edit.
import { useMemo, useState } from 'react';
import { checklistCounts } from '../../domain/checklist';
import { availableDistricts, licenseWarnings } from '../../domain/lifecycle';
import { syncChecklist } from '../../domain/questionEngine';
import { QUESTION_DEFS } from '../../domain/questions';
import type { ModuleId, OnboardingRecord } from '../../domain/types';
import { getDistrict, getImplementers, getModules, moduleName } from '../../services/catalog';
import { useDistricts, useOnboardingStore } from '../../services/onboardingStore';
import { ConfirmDialog, Drawer, Notice, StatusChip } from '../ui/primitives';
import { btnPrimary, btnSecondary, inputCls } from '../ui/styles';
import { SearchSelect } from '../ui/SearchSelect';
import { useOnboardingToast } from '../ui/toastContext';

/** Same day next month (Jan 31 becomes the last day of February), as a local YYYY-MM-DD. */
const oneMonthFromToday = () => {
  const d = new Date();
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + 1);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function RecordFormDrawer({ mode, record, onClose }: { mode: 'add' | 'edit'; record?: OnboardingRecord; onClose: () => void }) {
  const store = useOnboardingStore();
  const records = useOnboardingStore((s) => s.records);
  const districts = useDistricts();
  const { showToast } = useOnboardingToast();

  const initial = useMemo(
    () => ({
      districtId: record?.districtId ?? '',
      implementerId: record?.leadImplementerId ?? '',
      // Add New starts with every module checked: districts almost always take them all (SME review, 2026-12-09).
      moduleIds: record?.moduleIds ?? getModules().map((m) => m.id),
      dueDate: record?.dueDate ?? oneMonthFromToday(),
    }),
    [record],
  );
  const [form, setForm] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const district = getDistrict(form.districtId);
  // Add New lists only districts that can be onboarded (no onboarding other than Cancelled, not implemented, not a demo).
  // Edit shows the record's own district, locked.
  const districtOptions = useMemo(
    () => (mode === 'add' ? availableDistricts(districts, records) : districts.filter((d) => d.id === record?.districtId)),
    [mode, districts, records, record?.districtId],
  );
  const warnings = licenseWarnings(district, form.moduleIds);

  const errors = {
    district: !form.districtId ? 'Select a district.' : null,
    implementer: !form.implementerId ? 'Select a Lead Implementer.' : null,
    modules: form.moduleIds.length === 0 ? 'Select at least one module.' : null,
    dueDate: !form.dueDate ? 'Enter a customer due date.' : null,
  };

  // Impact summary on edit: what the checklist will do when modules change (UI-03 Module changes).
  const impact = useMemo(() => {
    if (mode !== 'edit' || !record) return null;
    if (form.moduleIds.slice().sort().join() === record.moduleIds.slice().sort().join() || form.moduleIds.length === 0) return null;
    const sync = syncChecklist(record.checklist.items, form.moduleIds, QUESTION_DEFS);
    const answeredRetired = sync.retired.filter((id) => record.checklist.answers[id] !== undefined);
    return { ...sync, answeredRetired };
  }, [mode, record, form.moduleIds]);

  const toggleModule = (id: ModuleId) =>
    setForm((f) => ({ ...f, moduleIds: f.moduleIds.includes(id) ? f.moduleIds.filter((m) => m !== id) : [...f.moduleIds, id] }));

  const save = () => {
    setSubmitted(true);
    if (Object.values(errors).some(Boolean) || saving) return;
    setSaving(true);
    const result =
      mode === 'add'
        ? store.create({ districtId: form.districtId, implementerId: form.implementerId, moduleIds: form.moduleIds, dueDate: form.dueDate })
        : store.edit(record!.id, { implementerId: form.implementerId, moduleIds: form.moduleIds, dueDate: form.dueDate });
    setSaving(false);
    if (!result.ok) {
      setSaveError(result.error);
      return;
    }
    showToast(mode === 'add' ? 'Onboarding configuration created. Checklist generated (Draft).' : 'Onboarding configuration updated.', 'success');
    onClose();
  };

  const requestClose = () => (dirty ? setConfirmDiscard(true) : onClose());

  return (
    <>
      <Drawer
        title={mode === 'add' ? 'Add Onboarding Configuration' : 'Edit Onboarding Configuration'}
        subtitle={mode === 'edit' ? record?.districtName : undefined}
        onClose={requestClose}
        footer={
          <div className="flex w-full items-center justify-between">
            <button className={btnSecondary} onClick={requestClose}>Cancel</button>
            <button className={btnPrimary} onClick={save} disabled={saving || (mode === 'edit' && !dirty)}>Save</button>
          </div>
        }
      >
        <div className="space-y-5">
          {mode === 'edit' && record && (
            <div className="flex items-center gap-2 text-sm text-gray-600">Current status <StatusChip status={record.status} /></div>
          )}

          <SearchSelect
            label="District"
            required
            disabled={mode === 'edit'}
            options={districtOptions.map((d) => ({ value: d.id, label: d.name }))}
            value={form.districtId}
            onChange={(v) => setForm({ ...form, districtId: v })}
            error={submitted ? errors.district : null}
          />
          {mode === 'edit' ? (
            <p className="-mt-3 text-xs text-gray-500">The district cannot change after creation.</p>
          ) : (
            <p className="-mt-3 text-xs text-gray-500">Not listed? The district already has an onboarding, is marked Implementation complete, or is a demo district.</p>
          )}

          <SearchSelect
            label="Lead Implementer"
            required
            options={getImplementers().map((i) => ({ value: i.id, label: i.name }))}
            value={form.implementerId}
            onChange={(v) => setForm({ ...form, implementerId: v })}
            error={submitted ? errors.implementer : null}
          />

          <fieldset>
            <legend className="text-sm font-semibold text-gray-700">Modules <span className="text-red-600">*</span></legend>
            <p className="text-xs text-gray-500 mb-2">Pick modules, not questions. The checklist is generated from the modules you select.</p>
            <div className="space-y-2">
              {getModules().map((m) => {
                const missing = warnings.some((w) => w.kind === 'missing' && w.moduleId === m.id) && form.moduleIds.includes(m.id);
                return (
                  <label key={m.id} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${form.moduleIds.includes(m.id) ? 'border-primary bg-primary/5' : 'border-gray-200'}`}>
                    <input type="checkbox" className="mt-1" checked={form.moduleIds.includes(m.id)} onChange={() => toggleModule(m.id)} />
                    <span className="text-sm">
                      <span className="font-semibold text-gray-900">{m.name}</span>
                      <span className="block text-xs text-gray-500">{m.description}</span>
                      {missing && <span className="mt-1 block text-xs font-semibold text-amber-700">No {m.name} license found for this district. You can still save.</span>}
                    </span>
                  </label>
                );
              })}
            </div>
            {submitted && errors.modules && <p className="mt-1 text-xs text-red-600">{errors.modules}</p>}
            {warnings.some((w) => w.kind === 'unavailable') && (
              <div className="mt-2"><Notice>License information is unavailable for this district. You can still continue.</Notice></div>
            )}
          </fieldset>

          <label className="block text-sm font-semibold text-gray-700">
            Customer due date <span className="text-red-600">*</span>
            <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className={`${inputCls} mt-1 font-normal`} aria-invalid={submitted && !!errors.dueDate} />
            <span className="mt-1 block text-xs font-normal text-gray-500">When the district should finish and submit its checklist. Overdue open records appear under Needs attention.</span>
            {submitted && errors.dueDate && <span className="text-xs text-red-600">{errors.dueDate}</span>}
          </label>

          {impact && (
            <Notice tone="blue">
              <p className="font-semibold">Checklist impact</p>
              <ul className="list-disc pl-5">
                <li>{impact.added.length} question(s) added</li>
                <li>{impact.retired.length} question(s) retired (answers and history kept){impact.answeredRetired.length > 0 && `; ${impact.answeredRetired.length} already have responses and will leave the active checklist`}</li>
                <li>{impact.restored.length} question(s) restored</li>
              </ul>
              {record && checklistCounts(record).approved > 0 && <p className="mt-1 font-semibold">Some answers are already approved. The checklist will be flagged for re-review; nothing is reapplied automatically.</p>}
              <p className="mt-1 text-xs">Removing: {record?.moduleIds.filter((m) => !form.moduleIds.includes(m)).map(moduleName).join(', ') || 'none'}</p>
            </Notice>
          )}
          {saveError && <p className="text-sm text-red-600" role="alert">{saveError}</p>}
        </div>
      </Drawer>
      {confirmDiscard && (
        <ConfirmDialog title="Discard changes?" confirmLabel="Discard" cancelLabel="Keep editing" destructive onConfirm={onClose} onClose={() => setConfirmDiscard(false)}>
          <p>You have unsaved changes. They will be lost.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
