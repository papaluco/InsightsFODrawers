// What a district user sees at the Onboarding entry point: their own district's checklist (NXT-78521).
import { useNavigate } from 'react-router-dom';
import { onboardingPath } from '../../routes';
import { canViewChecklist } from '../../domain/access';
import { checklistCounts, checklistStatus } from '../../domain/checklist';
import { moduleNames } from '../../services/catalog';
import { useOnboardingStore, usePersona } from '../../services/onboardingStore';
import { EmptyState, SectionCard, StatusChip } from '../ui/primitives';
import { btnPrimary } from '../ui/styles';
import { formatDate } from '../ui/format';

export function DistrictHome() {
  const navigate = useNavigate();
  const persona = usePersona();
  const records = useOnboardingStore((s) => s.records);

  const mine = records.filter((r) => r.districtId === persona.districtId);
  const current = mine.find((r) => r.status !== 'Closed' && r.status !== 'Cancelled') ?? mine[0];
  const allowed = current ? canViewChecklist(persona, current) : null;
  const counts = current ? checklistCounts(current) : null;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-gray-900">Onboarding Checklist</h1>
        <p className="text-sm text-gray-500 mt-1">Answer the questions for your district. Your SchoolCafé implementation team reviews them before anything is configured.</p>
      </header>
      {!current || !counts || !allowed?.allowed ? (
        <SectionCard>
          <EmptyState title="No onboarding checklist is available yet" hint="Your implementation team will let you know when it is ready." />
        </SectionCard>
      ) : (
        <SectionCard title={current.districtName} subtitle={`Modules: ${moduleNames(current.moduleIds).join(', ')}`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2 text-sm text-gray-700">
              <div className="flex items-center gap-2">Checklist status <StatusChip status={checklistStatus(current)} /></div>
              <p>Please finish by <strong>{formatDate(current.dueDate)}</strong>.</p>
              <p>{counts.answered} of {counts.total} questions answered · {counts.approved} approved{counts.pending > 0 && ` · ${counts.pending} waiting for review`}.</p>
              {counts.returned > 0 && <p className="text-red-700">{counts.returned} answer(s) were returned for correction. Open the checklist to see why.</p>}
            </div>
            <button className={btnPrimary} onClick={() => navigate(onboardingPath.checklist(current.id))}>
              {counts.returned > 0 ? 'Correct and resubmit' : counts.answered === 0 ? 'Open Checklist' : 'Continue Checklist'}
            </button>
          </div>
        </SectionCard>
      )}
    </div>
  );
}
