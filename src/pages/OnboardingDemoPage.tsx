// Onboarding (demo) page shell. Hosted from the Settings Hub card "Demo – Onboarding" at /settings/onboarding-demo.
// Spec: docs/onboarding/spec.md. All data is simulated and kept in the browser.
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { ONBOARDING_BASE, onboardingPath } from '../features/onboarding/routes';
import { isInternal, PERSONAS } from '../features/onboarding/domain/access';
import { OnboardingList } from '../features/onboarding/components/list/OnboardingList';
import { DistrictHome } from '../features/onboarding/components/checklist/DistrictHome';
import { ChecklistPage } from '../features/onboarding/components/checklist/ChecklistPage';
import { FulfillmentPage } from '../features/onboarding/components/fulfillment/FulfillmentPage';
import { DataExchangePage } from '../features/onboarding/components/dataExchange/DataExchangePage';
import { VerificationPage } from '../features/onboarding/components/dataExchange/VerificationPage';
import { MetricsPage } from '../features/onboarding/components/reports/MetricsPage';
import { WorkloadPage } from '../features/onboarding/components/workload/WorkloadPage';
import { QuestionSettingsPage } from '../features/onboarding/components/settings/QuestionSettingsPage';
import { ListStateContext, useCreateListState } from '../features/onboarding/components/list/listState';
import { OnboardingToastProvider } from '../features/onboarding/components/ui/toast';
import { useOnboardingToast } from '../features/onboarding/components/ui/toastContext';
import { Notice } from '../features/onboarding/components/ui/primitives';
import { btnSecondary, inputCls } from '../features/onboarding/components/ui/styles';
import { useOnboardingStore, usePersona } from '../features/onboarding/services/onboardingStore';

function PersonaBar() {
  const persona = usePersona();
  const setPersona = useOnboardingStore((s) => s.setPersona);
  const reset = useOnboardingStore((s) => s.resetDemo);
  const { showToast } = useOnboardingToast();
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
      <div className="text-sm text-amber-900">
        <span className="font-bold">Prototype.</span> Roles are simulated and nothing is saved outside this browser.
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-amber-900">
          Viewing as
          <select aria-label="Viewing as" className={`${inputCls} max-w-[18rem] py-1.5`} value={persona.id} onChange={(e) => setPersona(e.target.value)}>
            {PERSONAS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        <button
          className={btnSecondary}
          onClick={() => {
            reset();
            showToast('Demo data reset to the starting set.', 'info');
          }}
        >
          <RotateCcw size={14} /> Reset demo data
        </button>
      </div>
    </div>
  );
}

function Home() {
  const persona = usePersona();
  return isInternal(persona) ? <OnboardingList /> : <DistrictHome />;
}

function NotFound() {
  return (
    <div className="space-y-3">
      <Notice tone="red">That onboarding page was not found.</Notice>
      <Link to={onboardingPath.home()} className="text-sm font-semibold text-primary hover:underline">Back to Onboarding</Link>
    </div>
  );
}

const OnboardingDemoPage = () => {
  const listState = useCreateListState();
  // One back button per screen: the Settings Hub link is only the way out from the Onboarding list itself.
  // Every other screen has just its own Back, which returns to the Onboarding list.
  const atHome = useLocation().pathname.replace(/\/+$/, '') === ONBOARDING_BASE;
  return (
    <OnboardingToastProvider>
      <ListStateContext.Provider value={listState}>
        <div className="min-h-full">
          {atHome && (
            <Link to="/settings" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-gray-500 hover:text-gray-800">
              <ArrowLeft size={14} /> Settings Hub
            </Link>
          )}
          <PersonaBar />
          <Routes>
            <Route index element={<Home />} />
            <Route path="reports" element={<MetricsPage />} />
            <Route path="workload" element={<WorkloadPage />} />
            <Route path="question-settings" element={<QuestionSettingsPage />} />
            <Route path=":id/checklist" element={<ChecklistPage />} />
            <Route path=":id/fulfillment" element={<FulfillmentPage />} />
            <Route path=":id/data-exchange" element={<DataExchangePage />} />
            <Route path=":id/data-exchange/:itemId" element={<VerificationPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </ListStateContext.Provider>
    </OnboardingToastProvider>
  );
};

export default OnboardingDemoPage;
