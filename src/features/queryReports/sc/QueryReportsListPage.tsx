// Screens 1 and 2: the Query Reports list and the Templates tab (brief: Screens: SchoolCafé Query Reports).
// Same layout as Custom Reports (sc-custom-reports-list.png): breadcrumb and title, + New, ⚙ for CyberSoft roles, tabs,
// a collapsible Filters panel with Reset and Apply, and the grid with ★, Name, …, the edit pencil and the actions menu.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ChevronDown, Download, Loader2, MoreVertical, Pencil, Plus, Settings } from 'lucide-react';
import { useToast } from '../../../components/Common/toastContext';
import { ActionMenu, type ActionMenuItem } from '../../goals/components/ActionMenu';
import { ConfirmDialog } from '../../onboarding/components/ui/primitives';
import {
  canCreateReports,
  canEditReport,
  canManageTemplates,
  canOpenScAdmin,
  reportActions,
  reportRef,
  type ReportAction,
} from '../access/access';
import { DEMO_DISTRICTS } from '../access/personas';
import { demoNow } from '../engine/demoClock';
import { toDelimited } from '../engine/files';
import { downloadBytes, textBytes } from '../workspace/fileStore';
import { QR_ROUTES } from '../routes';
import {
  cloneReport,
  deleteReport,
  listDistrictUsers,
  listReports,
  listTemplates,
  setTemplateStatus,
  toggleFavorite,
  type DistrictUser,
  type SavedReport,
} from '../service/reportsService';
import { useViewer } from '../store/prototypeStore';
import {
  EMPTY_FILTERS,
  filterReports,
  formatDate,
  formatDateTime,
  healthTooltip,
  listExportTable,
  MODULE_LABEL,
  nextSort,
  sortReports,
  type ListFilters,
  type SortKey,
  type SortState,
} from './listModel';
import { ReportActionHost, type HostAction } from './workspace/ReportActionHost';
import { ScSelect, ScTextField } from './ui/ScForm';
import { ScBadge, ScPager, ScStar, ScTh, ScYesNo, scTd } from './ui/ScGrid';
import { ScButton, ScCard, ScPageHeader, ScTabs } from './ui/ScUi';

type Tab = 'reports' | 'templates';

const REPORTS_CRUMBS = [{ label: 'Reports' }, { label: 'Dashboard' }];

const ACTION_LABEL: Record<ReportAction, string> = {
  run: 'Run',
  viewConfiguration: 'View Configuration',
  viewHistory: 'View History',
  recentRuns: 'Recently Run Reports',
  emailNow: 'Email Now',
  distributeNow: 'Distribute Now',
  clone: 'Clone',
  delete: 'Delete',
};

/** Actions that open a report drawer (screens 7–11), handled by ReportActionHost. */
const DRAWER_ACTIONS: ReadonlySet<string> = new Set(['viewConfiguration', 'viewHistory', 'recentRuns', 'emailNow', 'distributeNow']);

export function QueryReportsListPage() {
  const viewer = useViewer();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'templates' ? 'templates' : 'reports';
  const setTab = (t: Tab) => setParams(t === 'templates' ? { tab: 'templates' } : {}, { replace: true });

  const [reports, setReports] = useState<SavedReport[] | null>(null);
  const [templates, setTemplates] = useState<SavedReport[] | null>(null);
  const [users, setUsers] = useState<DistrictUser[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [open, setOpen] = useState(true);
  const [draft, setDraft] = useState<ListFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<ListFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortState>({ key: 'name', dir: 'asc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [pendingDelete, setPendingDelete] = useState<SavedReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [drawer, setDrawer] = useState<{ action: HostAction; report: SavedReport } | null>(null);

  const district = DEMO_DISTRICTS.find((d) => d.regionId === viewer.regionId);
  const timeZone = district?.timeZone ?? 'America/Chicago';

  const load = useCallback(async () => {
    try {
      setError(null);
      const [r, t, u] = await Promise.all([listReports(viewer), listTemplates(viewer), listDistrictUsers(viewer)]);
      setReports(r);
      setTemplates(t);
      setUsers(u);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [viewer]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    const onReset = () => void load();
    window.addEventListener('qr-demo-reset', onReset);
    return () => window.removeEventListener('qr-demo-reset', onReset);
  }, [load]);
  useEffect(() => {
    setPage(1);
  }, [applied, tab, pageSize, sort]);
  // The filters and sort belong to the tab; switching starts clean (the Templates tab has different columns).
  useEffect(() => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setSort({ key: 'name', dir: 'asc' });
  }, [tab]);

  const source = tab === 'reports' ? reports : templates;
  const rows = useMemo(() => (source ? sortReports(filterReports(source, applied), sort) : []), [source, applied, sort]);
  const visible = rows.slice((page - 1) * pageSize, page * pageSize);

  const ownerOptions = useMemo(() => {
    const map = new Map<number, string>();
    for (const u of users) map.set(u.userId, u.name);
    for (const r of reports ?? []) if (r.ownerName) map.set(r.ownerUserId, r.ownerName);
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [users, reports]);

  const onSort = (key: string) => setSort((s) => nextSort(s, key as SortKey));

  const star = async (r: SavedReport) => {
    const update = (list: SavedReport[] | null) => list?.map((x) => (x.id === r.id ? { ...x, isFavorite: !x.isFavorite } : x)) ?? null;
    setReports(update);
    setTemplates(update);
    try {
      await toggleFavorite(viewer, r.id);
    } catch (err) {
      setReports((l) => l?.map((x) => (x.id === r.id ? { ...x, isFavorite: r.isFavorite } : x)) ?? null);
      setTemplates((l) => l?.map((x) => (x.id === r.id ? { ...x, isFavorite: r.isFavorite } : x)) ?? null);
      showToast((err as Error).message);
    }
  };

  const clone = async (r: SavedReport) => {
    try {
      const copy = await cloneReport(viewer, r.id);
      showToast(`Cloned "${r.name}". The copy is yours to change.`, 'success');
      navigate(`${QR_ROUTES.scQueryReport(copy.id)}?edit=1`);
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      await deleteReport(viewer, pendingDelete.id);
      showToast(`Deleted "${pendingDelete.name}".`, 'success');
      setPendingDelete(null);
      await load();
    } catch (err) {
      showToast((err as Error).message);
      setPendingDelete(null);
    } finally {
      setBusy(false);
    }
  };

  /** The grid as a real CSV file, with the current filters and sort. */
  const exportList = () => {
    const name = tab === 'reports' ? 'Query Reports' : 'Query Report templates';
    downloadBytes(`${name} ${demoNow().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8', textBytes(toDelimited(listExportTable(rows, tab, timeZone), 'CSV', true)));
    showToast(`Exported ${rows.length} ${rows.length === 1 ? 'row' : 'rows'}.`, 'success');
  };

  const onAction = (r: SavedReport, action: string) => {
    if (action === 'run') navigate(`${QR_ROUTES.scQueryReport(r.id)}?run=1`);
    else if (action === 'clone') void clone(r);
    else if (action === 'delete') setPendingDelete(r);
    else if (action === 'edit') navigate(`${QR_ROUTES.scQueryReport(r.id)}?edit=1`);
    else if (action === 'publish' || action === 'unpublish') {
      void setTemplateStatus(viewer, r.id, action === 'publish' ? 'Published' : 'Draft')
        .then((t) => {
          showToast(action === 'publish' ? `Published "${t.name}" as version ${t.templateVersion}.` : `"${t.name}" is a draft again.`, 'success');
          return load();
        })
        .catch((err) => showToast((err as Error).message));
    } else if (DRAWER_ACTIONS.has(action)) setDrawer({ action: action as HostAction, report: r });
  };

  const reportMenu = (r: SavedReport): Array<ActionMenuItem<string>> =>
    reportActions(viewer, reportRef(r), r.distributedMethods.length > 0).map((a) => ({
      id: a,
      label: ACTION_LABEL[a],
      danger: a === 'delete',
    }));

  const templateMenu = (r: SavedReport): Array<ActionMenuItem<string>> => {
    const items: Array<ActionMenuItem<string>> = [
      { id: 'run', label: 'Run' },
      { id: 'viewConfiguration', label: 'View Configuration' },
    ];
    if (canCreateReports(viewer)) items.push({ id: 'clone', label: 'Clone' });
    if (canManageTemplates(viewer)) {
      items.push({ id: 'edit', label: 'Edit' });
      items.push(r.templateStatus === 'Published' ? { id: 'unpublish', label: 'Unpublish' } : { id: 'publish', label: 'Publish' });
      items.push({ id: 'delete', label: 'Delete', danger: true });
    }
    return items;
  };

  return (
    <>
      <ScPageHeader
        crumbs={REPORTS_CRUMBS}
        title="Query Reports"
        actions={
          <>
            {canOpenScAdmin(viewer) && (
              <button
                type="button"
                onClick={() => navigate(QR_ROUTES.scAdmin)}
                className="flex h-10 w-10 items-center justify-center rounded text-primary hover:bg-primary/10"
                aria-label="SC Admin"
                title="SC Admin"
              >
                <Settings size={22} />
              </button>
            )}
            {canCreateReports(viewer) && (
              <ScButton onClick={() => navigate(QR_ROUTES.scQueryReportNew)}>
                <Plus size={16} aria-hidden /> New
              </ScButton>
            )}
          </>
        }
      />
      <ScTabs
        tabs={[
          { id: 'reports', label: 'Query Reports' },
          { id: 'templates', label: 'Templates' },
        ]}
        active={tab}
        onChange={setTab}
      />

      {/* Filters */}
      <ScCard className="mt-4">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center gap-3 px-5 py-4 text-left text-[16px] text-gray-900"
        >
          <ChevronDown size={20} className={`transition-transform ${open ? '' : '-rotate-90'}`} aria-hidden />
          Filters
        </button>
        {open && (
          <form
            className="px-3 pb-4"
            onSubmit={(e) => {
              e.preventDefault();
              setApplied(draft);
            }}
          >
            <div className="grid grid-cols-1 gap-x-3 gap-y-5 px-2 pt-2 sm:grid-cols-2 xl:grid-cols-4">
              <ScTextField label="Name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              <ScSelect label="Module" value={draft.module} onChange={(e) => setDraft({ ...draft, module: e.target.value as ListFilters['module'] })}>
                <option value="">All</option>
                <option value="DataExchange">Data Exchange</option>
                <option value="System">System</option>
              </ScSelect>
              {tab === 'reports' && (
                <>
                  <ScSelect label="Mode" value={draft.mode} onChange={(e) => setDraft({ ...draft, mode: e.target.value as ListFilters['mode'] })}>
                    <option value="">All</option>
                    <option value="Visual">Visual</option>
                    <option value="SQL">SQL</option>
                  </ScSelect>
                  <ScSelect label="Scheduled" value={draft.scheduled} onChange={(e) => setDraft({ ...draft, scheduled: e.target.value as ListFilters['scheduled'] })}>
                    <option value="">All</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </ScSelect>
                  <ScSelect label="Distributed" value={draft.distributed} onChange={(e) => setDraft({ ...draft, distributed: e.target.value as ListFilters['distributed'] })}>
                    <option value="">All</option>
                    <option>Email</option>
                    <option>Inbox</option>
                    <option>FTP</option>
                    <option>SFTP</option>
                  </ScSelect>
                  <ScSelect
                    label="Owner"
                    value={draft.ownerUserId}
                    onChange={(e) => setDraft({ ...draft, ownerUserId: e.target.value === '' ? '' : Number(e.target.value) })}
                  >
                    <option value="">All</option>
                    {ownerOptions.map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </ScSelect>
                </>
              )}
            </div>
            <div className="mt-5 flex justify-end gap-3 px-2">
              <ScButton
                variant="outline"
                onClick={() => {
                  setDraft(EMPTY_FILTERS);
                  setApplied(EMPTY_FILTERS);
                }}
              >
                Reset
              </ScButton>
              <ScButton type="submit">Apply</ScButton>
            </div>
          </form>
        )}
      </ScCard>

      {/* Grid */}
      <ScCard className="mt-4">
        <div className="flex h-[60px] items-center justify-end px-5">
          <button
            type="button"
            aria-label="Export the list"
            title="Export the list"
            onClick={exportList}
            className="rounded p-2 text-gray-700 hover:bg-gray-100"
          >
            <Download size={22} />
          </button>
        </div>
        {error && (
          <div role="alert" className="mx-5 mb-4 rounded border border-red-200 bg-red-50 px-4 py-3 text-[14px] text-red-800">
            Couldn't load the list: {error}{' '}
            <button type="button" className="font-semibold underline" onClick={() => void load()}>
              Try again
            </button>
          </div>
        )}
        {/* While the list loads show a loading state, not an empty grid (Prompt 3b item 4). */}
        <div className={`overflow-x-auto ${source === null ? 'hidden' : ''}`}>
          {tab === 'reports' ? (
            <table className="w-full min-w-[1000px] border-collapse">
              <thead>
                <tr className="border-t border-gray-200">
                  <ScTh className="w-14"><span className="sr-only">Favorite</span></ScTh>
                  <ScTh sortKey="name" sort={sort} onSort={onSort}>Name</ScTh>
                  <ScTh sortKey="module" sort={sort} onSort={onSort}>Module</ScTh>
                  <ScTh sortKey="mode" sort={sort} onSort={onSort}>Mode</ScTh>
                  <ScTh sortKey="scheduled" sort={sort} onSort={onSort}>Scheduled</ScTh>
                  <ScTh sortKey="distributed" sort={sort} onSort={onSort}>Distributed</ScTh>
                  <ScTh sortKey="owner" sort={sort} onSort={onSort}>Owner</ScTh>
                  <ScTh sortKey="lastRun" sort={sort} onSort={onSort}>Last run</ScTh>
                  <ScTh>Action(s)</ScTh>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50/60">
                    <td className={scTd}>
                      <ScStar on={r.isFavorite} onClick={() => void star(r)} label={`${r.isFavorite ? 'Remove' : 'Add'} ${r.name} ${r.isFavorite ? 'from' : 'to'} favorites`} />
                    </td>
                    <td className={`${scTd} max-w-[320px]`}>
                      <div className="flex items-center gap-2">
                        {r.health.status !== 'Healthy' && (
                          <span title={healthTooltip(r) ?? undefined} className={r.health.status === 'Broken' ? 'text-red-600' : 'text-amber-600'}>
                            <AlertTriangle size={18} aria-label={healthTooltip(r) ?? 'Needs attention'} />
                          </span>
                        )}
                        <button type="button" onClick={() => onAction(r, 'run')} className="truncate text-left font-medium text-gray-900 hover:text-primary hover:underline">
                          {r.name}
                        </button>
                        {r.health.pii && <span title="Uses PII columns. Only people with the PII viewer role get them." className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-900">PII</span>}
                      </div>
                    </td>
                    <td className={scTd}>{MODULE_LABEL[r.module]}</td>
                    <td className={scTd}>{r.mode}</td>
                    <td className={scTd}><ScYesNo yes={r.scheduled} /></td>
                    <td className={scTd}>{r.distributedMethods.join(', ')}</td>
                    <td className={scTd}>{r.ownerName}</td>
                    <td className={`${scTd} whitespace-nowrap`}>{formatDateTime(r.lastRun, timeZone)}</td>
                    <td className={scTd}>
                      <div className="flex items-center gap-1">
                        {canEditReport(viewer, reportRef(r)) ? (
                          <button type="button" onClick={() => onAction(r, 'edit')} aria-label={`Edit ${r.name}`} title="Edit" className="rounded p-2 text-gray-700 hover:bg-gray-100">
                            <Pencil size={18} />
                          </button>
                        ) : (
                          <span className="w-[34px]" />
                        )}
                        <ActionMenu
                          items={reportMenu(r)}
                          onSelect={(a) => onAction(r, a)}
                          label={`Actions for ${r.name}`}
                          trigger={<MoreVertical size={18} aria-hidden />}
                          triggerClassName="rounded p-2 text-gray-700 hover:bg-gray-100"
                          menuWidth="w-56"
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-[900px] border-collapse">
              <thead>
                <tr className="border-t border-gray-200">
                  <ScTh className="w-14"><span className="sr-only">Favorite</span></ScTh>
                  <ScTh sortKey="name" sort={sort} onSort={onSort}>Name</ScTh>
                  <ScTh sortKey="module" sort={sort} onSort={onSort}>Module</ScTh>
                  <ScTh sortKey="description" sort={sort} onSort={onSort}>Description</ScTh>
                  <ScTh sortKey="version" sort={sort} onSort={onSort}>Version</ScTh>
                  <ScTh sortKey="updated" sort={sort} onSort={onSort}>Updated</ScTh>
                  <ScTh>Action(s)</ScTh>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50/60">
                    <td className={scTd}>
                      <ScStar on={r.isFavorite} onClick={() => void star(r)} label={`${r.isFavorite ? 'Remove' : 'Add'} ${r.name} ${r.isFavorite ? 'from' : 'to'} favorites`} />
                    </td>
                    <td className={`${scTd} max-w-[280px]`}>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => onAction(r, 'run')} className="truncate text-left font-medium text-gray-900 hover:text-primary hover:underline">
                          {r.name}
                        </button>
                        {r.templateStatus === 'Draft' && <ScBadge tone="warn">Draft</ScBadge>}
                      </div>
                    </td>
                    <td className={scTd}>{MODULE_LABEL[r.module]}</td>
                    <td className={`${scTd} max-w-[360px] text-gray-700`}>{r.description}</td>
                    <td className={scTd}>{r.templateVersion ? `v${r.templateVersion}` : '—'}</td>
                    <td className={`${scTd} whitespace-nowrap`}>
                      {formatDate(r.updatedOn ?? r.createdOn, timeZone)}
                      {r.updatedByName && <div className="text-[12px] text-gray-600">{r.updatedByName}</div>}
                    </td>
                    <td className={scTd}>
                      <div className="flex items-center gap-1">
                        {canManageTemplates(viewer) ? (
                          <button type="button" onClick={() => onAction(r, 'edit')} aria-label={`Edit ${r.name}`} title="Edit" className="rounded p-2 text-gray-700 hover:bg-gray-100">
                            <Pencil size={18} />
                          </button>
                        ) : (
                          <span className="w-[34px]" />
                        )}
                        <ActionMenu
                          items={templateMenu(r)}
                          onSelect={(a) => onAction(r, a)}
                          label={`Actions for ${r.name}`}
                          trigger={<MoreVertical size={18} aria-hidden />}
                          triggerClassName="rounded p-2 text-gray-700 hover:bg-gray-100"
                          menuWidth="w-48"
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {source === null && !error && (
          <div role="status" aria-live="polite" className="px-5 py-8">
            <p className="flex items-center justify-center gap-2 text-[14px] text-gray-700"><Loader2 size={18} className="animate-spin text-primary" aria-hidden /> Loading {tab === 'reports' ? 'Query Reports' : 'templates'}…</p>
            <div className="mt-5 space-y-3" aria-hidden>
              {[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-10 animate-pulse rounded bg-gray-100" />)}
            </div>
          </div>
        )}
        {source !== null && rows.length === 0 && (
          <div className="px-5 py-12 text-center">
            <p className="text-[16px] font-semibold text-gray-900">
              {source.length === 0 ? (tab === 'reports' ? 'No Query Reports yet' : 'No templates yet') : 'Nothing matches these filters'}
            </p>
            <p className="mx-auto mt-1 max-w-md text-[14px] text-gray-600">
              {source.length === 0 && tab === 'reports'
                ? canCreateReports(viewer)
                  ? 'Start from a CyberSoft template, or build your own with New.'
                  : 'Ask someone with the Create permission to build one.'
                : source.length === 0
                  ? 'CyberSoft publishes templates for each module.'
                  : 'Try Reset to see everything.'}
            </p>
            {source.length === 0 && tab === 'reports' && (
              <div className="mt-4">
                <ScButton variant="outline" onClick={() => setTab('templates')}>
                  Browse templates
                </ScButton>
              </div>
            )}
          </div>
        )}
        {source !== null && rows.length > 0 && <ScPager page={page} pageSize={pageSize} total={rows.length} onPage={setPage} onPageSize={setPageSize} />}
      </ScCard>

      {drawer && <ReportActionHost action={drawer.action} report={drawer.report} onClose={() => setDrawer(null)} onDone={() => void load()} />}

      {pendingDelete && (
        <ConfirmDialog
          title={`Delete ${pendingDelete.scopeLevel === 'Template' ? 'template' : 'report'}?`}
          confirmLabel="Delete"
          destructive
          busy={busy}
          onConfirm={() => void confirmDelete()}
          onClose={() => !busy && setPendingDelete(null)}
        >
          <p>
            "{pendingDelete.name}" will be removed from the list. Its history stays in View History.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
