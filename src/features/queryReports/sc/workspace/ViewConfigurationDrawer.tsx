// Screen 9: View Configuration drawer. Read-only cards as in docs/query-reports/reference/insights-view-configuration.png:
// Details, Configuration (plain-English summary plus the SQL), Parameters, Distribution, Scheduling, Health. No Sharing card
// (decision 91: there is no sharing).

import { formatClockUS, formatIsoDateUS } from '../../engine/dateFormat';
import { SUMMARIZE_SECTION } from '../../workspace/labels';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { describeViews } from '../../workspace/views';
import { DEMO_DISTRICTS } from '../../access/personas';
import type { Dictionary } from '../../engine/dictionary';
import { DATE_SMART_CHOICES, SITE_TYPE_CHOICES } from '../../engine/parameters';
import { FORMAT_INFO } from '../../engine/files';
import type { DistributionState, ScheduleConfig } from '../../service/distributionService';
import type { SavedReport } from '../../service/reportsService';
import { describeConfiguration } from '../../workspace/describe';
import type { Directory } from '../../workspace/recipients';
import { formatDateTime, MODULE_LABEL } from '../listModel';
import { ScDrawer } from '../ui/ScDrawer';
import { ScBadge } from '../ui/ScGrid';

interface Props {
  report: SavedReport;
  dict: Dictionary;
  /** null while loading. */
  distribution: DistributionState | null;
  directory: Directory;
  /** T-SQL shown in the Configuration card (Visual: generated; SQL: the saved text). */
  sql: string | null;
  containsPii: boolean | null;
  timeZone: string;
  onClose: () => void;
}

function Card({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={`rounded-lg border border-gray-200 bg-white ${className}`}>
      <h3 className="border-b border-gray-100 px-5 py-3 text-[12px] font-bold uppercase tracking-[0.12em] text-primary">{title}</h3>
      <div className="space-y-3 px-5 py-4 text-[14px] text-gray-900">{children}</div>
    </section>
  );
}

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className="text-[11px] font-semibold uppercase tracking-wide text-gray-600">{label}</dt>
    <dd className="mt-0.5 font-medium text-gray-900">{children || <span className="text-gray-500">—</span>}</dd>
  </div>
);

const Empty = ({ children }: { children: ReactNode }) => <p className="italic text-gray-600">{children}</p>;

const smartName = (id: string) => [...DATE_SMART_CHOICES, ...SITE_TYPE_CHOICES].find((c) => c.id === id)?.name ?? id;

function scheduleText(s: ScheduleConfig): string[] {
  const time = formatClockUS(s.timeLocal);
  return s.kind === 'Once'
    ? [`Once, on ${formatIsoDateUS(s.startDate)} at ${time}`]
    : [`Recurring on ${s.days.join(', ')} at ${time}`, `Starts ${formatIsoDateUS(s.startDate)}${s.endDate ? `, ends ${formatIsoDateUS(s.endDate)}` : ', no end date'}`];
}

export function ViewConfigurationDrawer({ report, dict, distribution, directory, sql, containsPii, timeZone, onClose }: Props) {
  // Prompt 4 item 28: the saved views (name and type). SchoolCafe never shows Chart or Pivot, so only Table and Print are listed there.
  const inSc = useLocation().pathname.startsWith('/sc');
  const views = describeViews(report.views ?? [], !inSc);
  const summary = report.mode === 'Visual' && report.visual ? describeConfiguration(report.visual, dict, report.parameters) : null;
  const names = (ids: number[]) => ids.map((id) => directory.users.find((u) => u.userId === id)?.name ?? `User ${id}`);
  const roles = (ids: number[]) => ids.map((id) => directory.roles.find((r) => r.roleId === id)?.name ?? `Role ${id}`);
  const dist = distribution?.distribution;
  const sched = distribution?.schedule;
  const scope = report.scopeLevel === 'Global' || report.regionIds.length !== 1 ? (report.regionIds.length ? `${report.regionIds.length} districts` : 'All districts') : DEMO_DISTRICTS.find((d) => d.regionId === report.regionIds[0])?.name;

  return (
    <ScDrawer title={report.name} subtitle="View report parameters and automation settings" width="max-w-[920px]" onClose={onClose}>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <Card title="Details">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div className="col-span-2"><Field label="Name">{report.name}</Field></div>
            <div className="col-span-2"><Field label="Description">{report.description}</Field></div>
            <Field label="Owner">{report.ownerName}</Field>
            <Field label="District">{scope}</Field>
            <Field label="Module">{MODULE_LABEL[report.module]}</Field>
            <Field label="Mode">{report.mode}</Field>
            <Field label="Contains PII">{containsPii === null ? '' : containsPii ? 'Yes' : 'No'}</Field>
            <Field label="Version">{report.version}</Field>
            <Field label="Created">{formatDateTime(report.createdOn, timeZone)}{report.createdByName ? ` by ${report.createdByName}` : ''}</Field>
            <Field label="Updated">{report.updatedOn ? `${formatDateTime(report.updatedOn, timeZone)}${report.updatedByName ? ` by ${report.updatedByName}` : ''}` : ''}</Field>
          </dl>
        </Card>

        <Card title="Configuration">
          {summary ? (
            <dl className="space-y-3">
              <Field label="Reads from">{summary.source}</Field>
              <Field label="Columns">{summary.columns.join(', ')}</Field>
              <Field label="Filters">{summary.filters.length ? <ul className="list-disc pl-5">{summary.filters.map((f, i) => <li key={i}>{f}</li>)}</ul> : 'None'}</Field>
              {summary.summary.length > 0 && <Field label={SUMMARIZE_SECTION}><ul className="list-disc pl-5">{summary.summary.map((f, i) => <li key={i}>{f}</li>)}</ul></Field>}
              {summary.sort.length > 0 && <Field label="Sorted by">{summary.sort.join(', ')}</Field>}
              {summary.options.length > 0 && <Field label="Options">{summary.options.join(', ')}</Field>}
            </dl>
          ) : (
            <Empty>This is an SQL report. Its query is below.</Empty>
          )}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-600">Saved views</p>
            <ul className="mt-1 space-y-1">
              {views.map((v) => <li key={v.id} className="flex items-baseline justify-between gap-3"><span className="font-medium">{v.name}</span><span className="text-gray-700">{v.kind}</span></li>)}
            </ul>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-600">SQL</p>
            <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap rounded border border-gray-200 bg-gray-50 p-3 font-mono text-[12px] leading-relaxed text-gray-900">{sql ?? 'Not available.'}</pre>
          </div>
        </Card>

        <Card title="Parameters">
          {report.parameters.length === 0 ? (
            <Empty>This report has no parameters.</Empty>
          ) : (
            <ul className="space-y-2">
              {report.parameters.map((p) => (
                <li key={p.name} className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium">{p.label}{p.required && <span className="text-red-600"> *</span>}</span>
                  <span className="text-gray-700">{p.default ? ('smart' in p.default ? smartName(p.default.smart) : Array.isArray(p.default.value) ? p.default.value.join(', ') : String(p.default.value)) : 'No default'}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Distribution">
          {!distribution ? <Empty>Loading…</Empty> : !dist?.enabled ? (
            <Empty>Distribution is not enabled for this report.</Empty>
          ) : (
            <dl className="space-y-3">
              <Field label="Format">{FORMAT_INFO[dist.format].label}</Field>
              <Field label="Headers">{dist.includeHeaders ? 'Included' : 'Not included'}</Field>
              {dist.customFileName && <Field label="File name">{dist.customFileName}</Field>}
              {dist.threshold !== null && <Field label="Threshold">Sent only with {dist.threshold}+ rows</Field>}
              {dist.email && <Field label="Email">{[...names(dist.email.userIds), ...roles(dist.email.roleIds).map((r) => `${r} (role)`), ...dist.email.externalEmails].join(', ')}</Field>}
              {dist.inbox && <Field label="Inbox">{[...names(dist.inbox.userIds), ...roles(dist.inbox.roleIds).map((r) => `${r} (role)`)].join(', ')}</Field>}
              {dist.ftp && <Field label={dist.ftp.type}>{dist.ftp.type.toLowerCase()}://{dist.ftp.host}:{dist.ftp.port}{dist.ftp.folder} as {dist.ftp.username}</Field>}
            </dl>
          )}
        </Card>

        <Card title="Scheduling">
          {!distribution ? <Empty>Loading…</Empty> : !sched?.enabled ? <Empty>Scheduling is not enabled for this report.</Empty> : (
            <ul className="space-y-1">{scheduleText(sched).map((t) => <li key={t}>{t}</li>)}{sched.nextRun && <li className="text-gray-700">Next run {formatDateTime(sched.nextRun, timeZone)}</li>}</ul>
          )}
        </Card>

        <Card title="Health">
          <p className="flex items-center gap-2">
            <ScBadge tone={report.health.status === 'Healthy' ? 'yes' : report.health.status === 'Broken' ? 'danger' : 'warn'}>{report.health.status}</ScBadge>
            {report.health.checkedOn && <span className="text-[13px] text-gray-600">checked {formatDateTime(report.health.checkedOn, timeZone)}</span>}
          </p>
          {report.health.issues.length > 0 && <ul className="list-disc space-y-1 pl-5">{report.health.issues.map((i) => <li key={i}>{i}</li>)}</ul>}
        </Card>
      </div>
    </ScDrawer>
  );
}
