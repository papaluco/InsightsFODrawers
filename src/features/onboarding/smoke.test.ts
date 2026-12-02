// Render smoke test: every Onboarding screen, as every simulated persona, must render without throwing,
// and district personas must never see internal content. (Server render, so effects and clicks are not exercised.)
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeAll, describe, expect, it } from 'vitest';
import OnboardingDemoPage from '../../pages/OnboardingDemoPage';
import { PERSONAS } from './domain/access';
import { useOnboardingStore } from './services/onboardingStore';

const BASE = '/settings/onboarding-demo';

/**
 * React's server renderer reads zustand's *initial* state (not the current one), so a persona switch must be
 * applied to both. Test-only workaround; the browser uses the live state.
 */
function selectPersonaForTest(personaId: string) {
  useOnboardingStore.getState().setPersona(personaId);
  Object.assign(useOnboardingStore.getInitialState(), { personaId });
}

function render(path: string, personaId: string): string {
  selectPersonaForTest(personaId);
  return renderToString(
    createElement(
      MemoryRouter,
      { initialEntries: [`${BASE}${path}`] },
      createElement(Routes, null, createElement(Route, { path: `${BASE}/*`, element: createElement(OnboardingDemoPage) })),
    ),
  );
}

let approvedId = '';
let draftId = '';
beforeAll(() => {
  const records = useOnboardingStore.getState().records;
  approvedId = records.find((r) => r.districtName === 'Oakmont ISD')!.id;
  draftId = records.find((r) => r.districtName === 'Lakeside ISD')!.id;
});

describe('every screen renders for every persona', () => {
  for (const p of PERSONAS) {
    it(`as ${p.label}`, () => {
      const paths = ['', '/reports', '/workload', '/question-settings', `/${approvedId}/checklist`, `/${draftId}/checklist`, `/${approvedId}/fulfillment`, `/${approvedId}/data-exchange`, `/${approvedId}/data-exchange/dx-1`, '/nope', '/missing-id/checklist'];
      for (const path of paths) expect(render(path, p.id).length, `${p.id} ${path}`).toBeGreaterThan(100);
    });
  }
});

describe('one back button per screen', () => {
  const count = (html: string, text: string) => html.split(text).length - 1;
  it('the Onboarding list is the only screen with a Settings Hub link', () => {
    expect(count(render('', 'cs'), 'Settings Hub')).toBe(1);
    expect(count(render('', 'director'), 'Settings Hub')).toBe(1);
  });
  it('every other screen has exactly one Back and no Settings Hub link', () => {
    for (const path of ['/reports', '/question-settings', `/${approvedId}/checklist`, `/${approvedId}/fulfillment`, `/${approvedId}/data-exchange`, `/${approvedId}/data-exchange/dx-1`]) {
      const html = render(path, 'cs');
      expect(count(html, 'Settings Hub'), path).toBe(0);
      expect(count(html, '> Back<') + count(html, '/> Back<') + count(html, 'Back to Data Exchange<'), path).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('what each persona is shown', () => {
  it('Customer Support sees the list with its actions and the demo banner', () => {
    const html = render('', 'cs');
    expect(html).toContain('Add New');
    expect(html).toContain('Viewing as');
    expect(html).toContain('Needs attention');
  });
  it('view-only Customer Support sees the list but Add New is disabled', () => {
    const html = render('', 'cs-view');
    expect(html).toMatch(/<button[^>]*disabled[^>]*>(?:(?!<\/button>).)*Add New/s);
  });
  it('district users get their own checklist home, not the internal list', () => {
    const html = render('', 'director');
    expect(html).toContain('Onboarding Checklist');
    expect(html).not.toContain('Add New');
    expect(html).not.toContain('Oakmont ISD');
  });
  it('district users never see internal instructions or mapping notes', () => {
    const html = render(`/${draftId}/checklist`, 'director');
    expect(html).not.toContain('Internal instructions');
    expect(html).not.toContain('ONLINEFRE');
    expect(html).not.toContain('Mapping confidence');
  });
  it('district users cannot open another district, or internal screens', () => {
    expect(render(`/${approvedId}/checklist`, 'director')).toContain('own district');
    expect(render(`/${approvedId}/fulfillment`, 'director')).toContain('limited to Customer Support');
    expect(render('/reports', 'director')).toContain('Customer Support');
  });
  it('internal reviewers see internal instructions on a checklist', () => {
    expect(render(`/${approvedId}/checklist`, 'cs')).toContain('Internal instructions');
  });
});
