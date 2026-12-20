// Screen 7: Distribute drawer. The Custom Reports Distribution and Scheduling fields in one drawer with two sections
// ("Copy from sharing" is removed, brief screen 7). Matches sc-custom-reports-wizard-distribution*.png and ...-scheduling.png.
//
// Rules: a report is saved before it is distributed. Each recipient's PII access is checked when the report is sent, not here.
// Delivery is simulated in the prototype (workspace/deliver.ts). The FTP password is never stored.

import { useMemo, useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { EXPORT_FORMATS, type ExportFormat } from '../../engine/files';
import { simulateFtpTest, validateFtp, type FtpForm } from '../../engine/ftp';
import { nextOccurrence, validateSchedule, WEEKDAYS, type ScheduleDef } from '../../engine/schedule';
import type { DistributionConfig, DistributionState, ScheduleConfig } from '../../service/distributionService';
import { EMPTY_DISTRIBUTION } from '../../service/distributionService';
import { parseEmails, type Directory } from '../../workspace/recipients';
import { ScChipPicker } from '../ui/ScChipPicker';
import { ScDrawer } from '../ui/ScDrawer';
import { ScCheckbox, ScRadioGroup, ScSelect, ScTextField, ScToggle } from '../ui/ScForm';
import { ScButton } from '../ui/ScUi';

interface Props {
  reportName: string;
  state: DistributionState;
  directory: Directory;
  timeZone: string;
  now: Date;
  /** Saves; returns an error message, or null. `distributeNow` also runs the distribution right away. */
  onSave: (distribution: DistributionConfig, schedule: ScheduleConfig, distributeNow: boolean) => Promise<string | null>;
  onClose: () => void;
}

const yn = [{ value: 'yes' as const, label: 'Yes' }, { value: 'no' as const, label: 'No' }];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="space-y-6">
      <h3 className="border-b border-gray-200 pb-2 text-[16px] font-semibold text-gray-900">{title}</h3>
      {children}
    </section>
  );
}

/** A channel row: the checkbox on the left, its fields on the right (Email, Inbox, FTP). */
function Channel({ label, checked, onChange, children }: { label: string; checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <div className="grid gap-4 border-t border-gray-200 pt-5 sm:grid-cols-[110px_1fr]">
      <div className="pt-2"><ScCheckbox label={<span className="text-[16px]">{label}</span>} checked={checked} onChange={onChange} /></div>
      <div className={`space-y-5 ${checked ? '' : 'pointer-events-none opacity-50'}`} aria-disabled={!checked}>{children}</div>
    </div>
  );
}

export function DistributeDrawer({ reportName, state, directory, timeZone, now, onSave, onClose }: Props) {
  const d = state.distribution ?? { ...EMPTY_DISTRIBUTION, enabled: true };
  const s = state.schedule;
  const hadFtp = !!state.distribution?.ftp;

  const [enabled, setEnabled] = useState(d.enabled);
  const [headers, setHeaders] = useState(d.includeHeaders);
  const [customName, setCustomName] = useState(!!d.customFileName);
  const [fileName, setFileName] = useState(d.customFileName ?? '');
  const [format, setFormat] = useState<ExportFormat>(d.format);
  const [thresholdOn, setThresholdOn] = useState(d.threshold !== null);
  const [threshold, setThreshold] = useState(d.threshold !== null ? String(d.threshold) : '1');

  const [emailOn, setEmailOn] = useState(!!d.email);
  const [emailUsers, setEmailUsers] = useState<number[]>(d.email?.userIds ?? []);
  const [emailRoles, setEmailRoles] = useState<number[]>(d.email?.roleIds ?? []);
  const [external, setExternal] = useState((d.email?.externalEmails ?? []).join(', '));
  const [inboxOn, setInboxOn] = useState(!!d.inbox);
  const [inboxUsers, setInboxUsers] = useState<number[]>(d.inbox?.userIds ?? []);
  const [inboxRoles, setInboxRoles] = useState<number[]>(d.inbox?.roleIds ?? []);

  const [ftpOn, setFtpOn] = useState(hadFtp);
  const [ftp, setFtp] = useState<FtpForm>({
    host: d.ftp?.host ?? '', port: d.ftp ? String(d.ftp.port) : '', folder: d.ftp?.folder ?? '', type: d.ftp?.type ?? '', username: d.ftp?.username ?? '', password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [test, setTest] = useState<{ busy: boolean; ok?: boolean; message?: string }>({ busy: false });

  const [scheduleOn, setScheduleOn] = useState(!!s?.enabled);
  const [kind, setKind] = useState<ScheduleConfig['kind']>(s?.kind ?? 'Recurring');
  const [startDate, setStartDate] = useState(s?.startDate ?? '');
  const [endDate, setEndDate] = useState(s?.endDate ?? '');
  const [days, setDays] = useState<string[]>(s?.days ?? []);
  const [time, setTime] = useState(s?.timeLocal ?? '');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<'save' | 'now' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const userOptions = useMemo(() => directory.users.filter((u) => u.active || emailUsers.includes(u.userId) || inboxUsers.includes(u.userId)).map((u) => ({ id: u.userId, label: u.name })), [directory, emailUsers, inboxUsers]);
  const roleOptions = useMemo(() => directory.roles.map((r) => ({ id: r.roleId, label: r.name })), [directory]);

  const validate = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (enabled) {
      if (customName && !fileName.trim()) e.fileName = 'Enter a file name.';
      if (thresholdOn && !(Number(threshold) >= 1)) e.threshold = 'Enter 1 or more.';
      if (!emailOn && !inboxOn && !ftpOn) e.channels = 'Choose at least one way to deliver the report: Email, Inbox or FTP.';
      if (emailOn) {
        const bad = parseEmails(external).invalid;
        if (bad.length) e.external = `Not an email address: ${bad.join(', ')}.`;
        else if (!emailUsers.length && !emailRoles.length && !parseEmails(external).valid.length) e.email = 'Choose a user or role, or add an email address.';
      }
      if (inboxOn && !inboxUsers.length && !inboxRoles.length) e.inbox = 'Choose a user or role.';
      if (ftpOn) Object.entries(validateFtp(ftp, !hadFtp)).forEach(([k, v]) => (e[`ftp.${k}`] = v));
    }
    if (scheduleOn) {
      if (!enabled) e.schedule = 'Turn distribution on to schedule it.';
      const def: ScheduleDef = { kind, startDate, endDate: kind === 'Recurring' && endDate ? endDate : null, days: kind === 'Recurring' ? days : [], timeLocal: time };
      Object.entries(validateSchedule(def)).forEach(([k, v]) => (e[`schedule.${k}`] = v));
      if (!Object.keys(e).some((k) => k.startsWith('schedule')) && !nextOccurrence(def, now, timeZone)) e['schedule.startDate'] = kind === 'Once' ? 'That time has already passed.' : 'No run falls between the start and end dates.';
    }
    return e;
  };

  const build = (): { distribution: DistributionConfig; schedule: ScheduleConfig } => {
    const ext = parseEmails(external).valid;
    const def: ScheduleDef = { kind, startDate, endDate: kind === 'Recurring' && endDate ? endDate : null, days: kind === 'Recurring' ? days : [], timeLocal: time };
    return {
      distribution: {
        enabled,
        includeHeaders: headers,
        customFileName: customName ? fileName.trim() : null,
        format,
        threshold: thresholdOn ? Number(threshold) : null,
        email: emailOn ? { userIds: emailUsers, roleIds: emailRoles, externalEmails: ext } : null,
        inbox: inboxOn ? { userIds: inboxUsers, roleIds: inboxRoles } : null,
        // The password is not part of what is saved.
        ftp: ftpOn ? { host: ftp.host.trim(), port: Number(ftp.port), folder: ftp.folder.trim(), type: ftp.type as 'FTP' | 'SFTP', username: ftp.username.trim() } : null,
      },
      schedule: scheduleOn
        ? { enabled: true, kind, startDate, endDate: def.endDate, days: def.days, timeLocal: time, nextRun: nextOccurrence(def, now, timeZone)?.toISOString() ?? null }
        : { enabled: false, kind: 'Recurring', startDate: '', endDate: null, days: [], timeLocal: '', nextRun: null },
    };
  };

  const submit = async (distributeNow: boolean) => {
    const e = validate();
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) {
      setFormError('Fix the highlighted fields.');
      return;
    }
    setBusy(distributeNow ? 'now' : 'save');
    const { distribution, schedule } = build();
    const message = await onSave(distribution, schedule, distributeNow);
    setBusy(null);
    if (message) setFormError(message);
  };

  const runTest = () => {
    setTest({ busy: true });
    window.setTimeout(() => {
      const r = simulateFtpTest(ftp);
      setTest({ busy: false, ok: r.ok, message: r.message });
    }, 700);
  };
  const setF = (k: keyof FtpForm, v: string) => setFtp((f) => ({ ...f, [k]: v }));
  const toggleDay = (day: string) => setDays((cur) => (cur.includes(day) ? cur.filter((x) => x !== day) : [...cur, day]));

  return (
    <ScDrawer
      title="Distribute"
      subtitle={reportName}
      width="max-w-[780px]"
      onClose={onClose}
      locked={busy !== null}
      footer={
        <>
          {formError && <p role="alert" className="mr-auto text-[13px] text-red-700">{formError}</p>}
          <ScButton variant="text" onClick={onClose} disabled={busy !== null}>Cancel</ScButton>
          <ScButton variant="outline" onClick={() => void submit(true)} disabled={busy !== null || !enabled} title={!enabled ? 'Turn distribution on first' : 'Save, then send the report now'}>
            {busy === 'now' ? 'Sending…' : 'Save and distribute now'}
          </ScButton>
          <ScButton onClick={() => void submit(false)} disabled={busy !== null}>{busy === 'save' ? 'Saving…' : 'Save'}</ScButton>
        </>
      }
    >
      <div className="space-y-10">
        <Section title="Distribution">
          <ScRadioGroup legend="Distribute this report?" required value={enabled ? 'yes' : 'no'} options={yn} onChange={(v) => setEnabled(v === 'yes')} />
          <fieldset disabled={!enabled} className={`space-y-6 ${enabled ? '' : 'opacity-50'}`}>
            <ScRadioGroup legend="Include Headers" value={headers ? 'yes' : 'no'} options={yn} onChange={(v) => setHeaders(v === 'yes')} />
            <ScRadioGroup legend="Custom File Name" value={customName ? 'yes' : 'no'} options={yn} onChange={(v) => setCustomName(v === 'yes')} />
            {customName && <ScTextField label="File Name" required value={fileName} maxLength={100} onChange={(e) => setFileName(e.target.value)} error={errors.fileName} hint="The date isn't added to a custom file name." />}
            <ScSelect label="Format" required value={format} onChange={(e) => setFormat(e.target.value as ExportFormat)} hint={format === 'PDF' ? "PDF uses the district's header and footer. Large reports stop at 2,000 rows; use CSV or Excel for everything." : undefined}>
              {EXPORT_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </ScSelect>
            <div className="space-y-3">
              <ScToggle label="Threshold" checked={thresholdOn} onChange={setThresholdOn} info="Only send the report when it returns at least this many rows. A run with fewer rows is logged but not sent." />
              {thresholdOn && <ScTextField label="Minimum rows" type="number" min={1} value={threshold} onChange={(e) => setThreshold(e.target.value)} error={errors.threshold} className="max-w-[240px]" />}
            </div>
            {errors.channels && <p role="alert" className="text-[13px] text-red-600">{errors.channels}</p>}

            <Channel label="Email" checked={emailOn} onChange={setEmailOn}>
              <div className="grid gap-4 sm:grid-cols-2">
                <ScChipPicker label="Users" options={userOptions} value={emailUsers} onChange={setEmailUsers} placeholder="Choose users" />
                <ScChipPicker label="Roles" options={roleOptions} value={emailRoles} onChange={setEmailRoles} placeholder="Choose roles" />
              </div>
              <ScTextField label="Add External Emails" value={external} onChange={(e) => setExternal(e.target.value)} error={errors.external ?? errors.email} hint="Separate addresses with commas. External addresses never receive PII." />
            </Channel>

            <Channel label="Inbox" checked={inboxOn} onChange={setInboxOn}>
              <div className="grid gap-4 sm:grid-cols-2">
                <ScChipPicker label="Users" options={userOptions} value={inboxUsers} onChange={setInboxUsers} placeholder="Choose users" error={errors.inbox} />
                <ScChipPicker label="Roles" options={roleOptions} value={inboxRoles} onChange={setInboxRoles} placeholder="Choose roles" />
              </div>
            </Channel>

            <Channel label="FTP" checked={ftpOn} onChange={setFtpOn}>
              <div className="grid gap-5 sm:grid-cols-3">
                <ScTextField label="FTP Host" required value={ftp.host} onChange={(e) => setF('host', e.target.value)} error={errors['ftp.host']} />
                <ScTextField label="FTP Port" required inputMode="numeric" value={ftp.port} onChange={(e) => setF('port', e.target.value)} error={errors['ftp.port']} />
                <ScTextField label="FTP Folder" value={ftp.folder} onChange={(e) => setF('folder', e.target.value)} />
                <ScSelect label="FTP Type" required value={ftp.type} onChange={(e) => setF('type', e.target.value)} error={errors['ftp.type']}>
                  <option value="">Choose…</option>
                  <option value="FTP">FTP</option>
                  <option value="SFTP">SFTP</option>
                </ScSelect>
                <ScTextField label="UserName" required value={ftp.username} onChange={(e) => setF('username', e.target.value)} error={errors['ftp.username']} autoComplete="off" />
                <div className="relative">
                  <ScTextField label="Password" required={!hadFtp} type={showPassword ? 'text' : 'password'} value={ftp.password} onChange={(e) => setF('password', e.target.value)} error={errors['ftp.password']} autoComplete="new-password" hint={hadFtp ? 'Not stored. Enter it to test the connection.' : 'Not stored in the demo.'} />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-2 top-2 rounded p-1 text-gray-600 hover:bg-gray-100">
                    {showPassword ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <ScButton variant="outline" onClick={runTest} disabled={test.busy || Object.keys(validateFtp(ftp)).length > 0}>
                  {test.busy ? <Loader2 size={14} className="animate-spin" aria-hidden /> : null} Test connection
                </ScButton>
                <span role="status" aria-live="polite" className={`text-[13px] ${test.ok ? 'text-emerald-800' : 'text-red-700'}`}>{test.message}</span>
              </div>
            </Channel>
          </fieldset>
        </Section>

        <Section title="Scheduling">
          <ScRadioGroup legend="Do you want to Schedule?" required value={scheduleOn ? 'yes' : 'no'} options={yn} onChange={(v) => setScheduleOn(v === 'yes')} />
          {errors.schedule && <p role="alert" className="text-[13px] text-red-600">{errors.schedule}</p>}
          {scheduleOn && (
            <div className="space-y-6">
              <ScRadioGroup legend="Do you want to Schedule Once or Recurring?" required value={kind} options={[{ value: 'Recurring' as const, label: 'Recurring' }, { value: 'Once' as const, label: 'Once' }]} onChange={setKind} />
              <div className="grid gap-5 sm:grid-cols-2">
                <ScTextField label="Start Date" required type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} error={errors['schedule.startDate']} />
                {kind === 'Recurring' && <ScTextField label="End Date" type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} error={errors['schedule.endDate']} hint="Leave blank to keep running." />}
                <ScTextField label={`Time (${timeZone.split('/')[1]?.replace('_', ' ') ?? timeZone})`} required type="time" value={time} onChange={(e) => setTime(e.target.value)} error={errors['schedule.timeLocal']} />
              </div>
              {kind === 'Recurring' && (
                <fieldset>
                  <legend className="mb-2 text-[13px] font-semibold text-gray-900">Days<span className="text-red-600"> *</span></legend>
                  <div className="flex flex-wrap gap-2">
                    {WEEKDAYS.map((day) => (
                      <button key={day} type="button" aria-pressed={days.includes(day)} onClick={() => toggleDay(day)} className={`h-9 w-14 rounded border text-[13px] font-semibold ${days.includes(day) ? 'border-primary bg-primary text-white' : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50'}`}>{day}</button>
                    ))}
                  </div>
                  {errors['schedule.days'] && <p role="alert" className="mt-1 text-[12px] text-red-600">{errors['schedule.days']}</p>}
                </fieldset>
              )}
              <p className="text-[13px] text-gray-600">In production a background job runs schedules. Here, use "Run due schedules now" in the demo bar to run what is due.</p>
            </div>
          )}
        </Section>
      </div>
    </ScDrawer>
  );
}
