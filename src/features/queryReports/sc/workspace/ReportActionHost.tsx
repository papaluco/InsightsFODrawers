// Opens one of the report drawers and does what it asks: View Configuration, Recently Run Reports, View History, Email Now,
// Distribute and Distribute Now (brief screens 7–11). Used by the list's actions menu and by the workspace, so the same rules
// and the same code run in both places. The rules live in workspace/ and engine/; this component wires them to drawers.

import { useEffect, useMemo, useState } from 'react';
import { useToast } from '../../../../components/Common/toastContext';
import { ConfirmDialog } from '../../../onboarding/components/ui/primitives';
import { currentUser, piiAccessFor } from '../../access/access';
import { DEMO_DISTRICTS } from '../../access/personas';
import { demoNow } from '../../engine/demoClock';
import { compileDraft, draftFromReport, effectiveParameters, generatedTsql, reconcileInputs, resolveDraftParameters } from '../../workspace/draft';
import { queryContextFor } from '../../access/access';
import { listRecipients, getDistribution, saveDistribution, type DistributionConfig, type DistributionState, type ScheduleConfig } from '../../service/distributionService';
import type { SavedReport } from '../../service/reportsService';
import { useViewer } from '../../store/prototypeStore';
import { performDelivery, type DeliverySource } from '../../workspace/deliver';
import { reportRegionIds } from '../../workspace/dueSchedules';
import { useDictionary } from '../../workspace/hooks';
import type { Directory } from '../../workspace/recipients';
import { deliveryDeps, notifyInboxChanged } from '../export/deliveryDeps';
import { DistributeDrawer } from './DistributeDrawer';
import { EmailNowDrawer, type EmailNowValues } from './EmailNowDrawer';
import { RecentRunsDrawer } from './RecentRunsDrawer';
import { ViewConfigurationDrawer } from './ViewConfigurationDrawer';
import { ViewHistoryDrawer } from './ViewHistoryDrawer';

export type HostAction = 'viewConfiguration' | 'recentRuns' | 'viewHistory' | 'emailNow' | 'distribute' | 'distributeNow';

interface Props {
  action: HostAction;
  /** The saved report. null only for Email Now on a report that isn't saved yet (then `source` is required). */
  report: SavedReport | null;
  /** What to run, when it isn't the saved report as it is: the workspace's unsaved draft and parameters. */
  source?: DeliverySource;
  onClose: () => void;
  /** After something changed (a distribution saved, a file sent): lists and run histories reload. */
  onDone?: () => void;
  runsRefreshKey?: number;
}

const tzFor = (regionId: number) => DEMO_DISTRICTS.find((d) => d.regionId === regionId)?.timeZone ?? 'America/Chicago';
const NEEDS_DIRECTORY: HostAction[] = ['viewConfiguration', 'emailNow', 'distribute', 'distributeNow'];
const NEEDS_DISTRIBUTION: HostAction[] = ['viewConfiguration', 'distribute', 'distributeNow'];

export function ReportActionHost({ action, report, source: override, onClose, onDone, runsRefreshKey }: Props) {
  const viewer = useViewer();
  const { showToast } = useToast();
  const me = currentUser(viewer);
  const { dict, calendars } = useDictionary();
  const [directory, setDirectory] = useState<Directory | null>(null);
  const [dist, setDist] = useState<DistributionState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const regionId = report && report.regionIds.length === 1 ? report.regionIds[0] : viewer.regionId;
  const timeZone = tzFor(regionId);
  const districtName = DEMO_DISTRICTS.find((d) => d.regionId === regionId)?.name ?? `District ${regionId}`;

  useEffect(() => {
    if (!NEEDS_DIRECTORY.includes(action)) return;
    let alive = true;
    listRecipients(viewer, regionId).then((d) => alive && setDirectory(d), (e) => alive && setError((e as Error).message));
    return () => { alive = false; };
  }, [action, viewer, regionId]);

  useEffect(() => {
    if (!report || !NEEDS_DISTRIBUTION.includes(action)) return;
    let alive = true;
    getDistribution(viewer, report.id).then((d) => alive && setDist(d), (e) => alive && setError((e as Error).message));
    return () => { alive = false; };
  }, [action, viewer, report]);

  // Report problems once, as a toast, and close.
  useEffect(() => {
    if (!error) return;
    showToast(error);
    onClose();
  }, [error]); // eslint-disable-line react-hooks/exhaustive-deps

  const source: DeliverySource | null = useMemo(() => {
    if (override) return override;
    if (!report) return null;
    return { reportId: report.id, name: report.name, draft: draftFromReport(report, viewer.regionId), regionIds: viewer.persona.kind === 'district' ? [viewer.regionId] : reportRegionIds(report, viewer.regionId) };
  }, [override, report, viewer]);

  const calendar = useMemo(() => calendars.find((c) => c.regionId === regionId) ?? { regionId, timeZone, schoolYears: [] }, [calendars, regionId, timeZone]);

  /** Runs the report and delivers it (workspace/deliver.ts), then tells the user what happened. */
  const deliver = async (trigger: 'Distribute Now' | 'Email Now', cfg: DistributionConfig & { subject?: string; message?: string }) => {
    if (!dict || !directory || !source) return { ok: false, message: 'Still loading. Try again in a moment.' };
    const outcome = await performDelivery(
      viewer,
      {
        source, dict, calendar, timeZone, now: demoNow(), districtName, trigger, format: cfg.format, includeHeaders: cfg.includeHeaders,
        customFileName: cfg.customFileName, threshold: cfg.threshold, email: cfg.email, inbox: cfg.inbox, ftp: cfg.ftp, directory, piiAccess: piiAccessFor(viewer),
        subject: cfg.subject, message: cfg.message,
      },
      deliveryDeps(viewer),
    );
    notifyInboxChanged();
    onDone?.();
    return outcome;
  };

  // --- View Configuration: the SQL and whether the report holds PII ---------------------------------------------
  const config = useMemo(() => {
    if (action !== 'viewConfiguration' || !report || !dict) return null;
    const draft = draftFromReport(report, viewer.regionId);
    const regionIds = viewer.persona.kind === 'district' ? [viewer.regionId] : reportRegionIds(report, viewer.regionId);
    const now = demoNow();
    const ctx = { ...queryContextFor(viewer, now, regionIds), piiViewer: true };
    const resolved = resolveDraftParameters(draft, reconcileInputs(effectiveParameters(draft), {}), calendar, now);
    const compiled = compileDraft(draft, dict, { ...ctx, parameters: resolved.values });
    return {
      sql: report.mode === 'SQL' ? report.sqlText : generatedTsql(draft, dict, ctx).tsql,
      containsPii: compiled.ok ? compiled.containsPii : null,
    };
  }, [action, report, dict, viewer, calendar]);

  if (action === 'recentRuns' && report) {
    return <RecentRunsDrawer viewer={viewer} reportId={report.id} reportName={report.name} timeZone={timeZone} refreshKey={runsRefreshKey} onClose={onClose} onMessage={(t, tone) => showToast(t, tone === 'success' ? 'success' : 'info')} />;
  }
  if (action === 'viewHistory' && report) {
    return <ViewHistoryDrawer viewer={viewer} reportId={report.id} reportName={report.name} timeZone={timeZone} onClose={onClose} />;
  }
  if (action === 'viewConfiguration' && report && dict && directory && config) {
    return <ViewConfigurationDrawer report={report} dict={dict} distribution={dist} directory={directory} sql={config.sql} containsPii={config.containsPii} timeZone={timeZone} onClose={onClose} />;
  }
  if (action === 'emailNow' && source && directory) {
    const send = async (v: EmailNowValues): Promise<string | null> => {
      const outcome = await deliver('Email Now', {
        enabled: true, includeHeaders: true, customFileName: null, format: v.format, threshold: null,
        email: { userIds: v.userIds, roleIds: [], externalEmails: v.externalEmails }, inbox: null, ftp: null, subject: v.subject, message: v.message,
      });
      if (!outcome.ok) return outcome.message;
      showToast(`Email sent. ${outcome.message}`, 'success');
      onClose();
      return null;
    };
    return <EmailNowDrawer reportName={source.name} senderName={me.name} directory={directory} onSend={send} onClose={onClose} />;
  }
  if (action === 'distribute' && report && dist && directory) {
    const save = async (distribution: DistributionConfig, schedule: ScheduleConfig, now: boolean): Promise<string | null> => {
      try {
        const saved = await saveDistribution(viewer, report.id, distribution, schedule);
        setDist(saved);
        onDone?.();
        if (now) {
          const outcome = await deliver('Distribute Now', distribution);
          showToast(outcome.ok ? `Saved. ${outcome.message}` : `Saved, but not sent: ${outcome.message}`, outcome.ok ? 'success' : 'info');
        } else {
          showToast(`Saved how "${report.name}" is distributed.`, 'success');
        }
        onClose();
        return null;
      } catch (err) {
        return (err as Error).message;
      }
    };
    return <DistributeDrawer reportName={report.name} state={dist} directory={directory} timeZone={timeZone} now={demoNow()} onSave={save} onClose={onClose} />;
  }
  if (action === 'distributeNow' && report && dist && directory && dict) {
    const d = dist.distribution;
    if (!d?.enabled) {
      return (
        <ConfirmDialog title="Distribution isn't set up" confirmLabel="OK" onConfirm={onClose} onClose={onClose}>
          <p>"{report.name}" has no distribution yet. Open the report and choose Distribute to set it up.</p>
        </ConfirmDialog>
      );
    }
    return (
      <ConfirmDialog
        title="Distribute now?"
        confirmLabel="Distribute now"
        onClose={onClose}
        onConfirm={() => {
          onClose();
          void deliver('Distribute Now', d).then((o) => showToast(o.ok ? o.message : `Not sent: ${o.message}`, o.ok ? 'success' : 'info'));
        }}
      >
        <p>"{report.name}" runs now and goes to everyone it's set up for ({[d.email && 'Email', d.inbox && 'Inbox', d.ftp && d.ftp.type].filter(Boolean).join(', ')}), in {d.format}. Each person's PII access is checked as it is sent.</p>
      </ConfirmDialog>
    );
  }
  return null;
}
