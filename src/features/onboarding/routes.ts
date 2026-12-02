// Absolute paths for the Onboarding demo (hosted at /settings/onboarding-demo/*). Absolute on purpose:
// relative navigation inside a splat route is easy to get wrong.
export const ONBOARDING_BASE = '/settings/onboarding-demo';

export const onboardingPath = {
  home: () => ONBOARDING_BASE,
  reports: () => `${ONBOARDING_BASE}/reports`,
  workload: () => `${ONBOARDING_BASE}/workload`,
  questionSettings: () => `${ONBOARDING_BASE}/question-settings`,
  checklist: (id: string) => `${ONBOARDING_BASE}/${id}/checklist`,
  fulfillment: (id: string) => `${ONBOARDING_BASE}/${id}/fulfillment`,
  dataExchange: (id: string) => `${ONBOARDING_BASE}/${id}/data-exchange`,
  verification: (id: string, itemId: string) => `${ONBOARDING_BASE}/${id}/data-exchange/${itemId}`,
};
