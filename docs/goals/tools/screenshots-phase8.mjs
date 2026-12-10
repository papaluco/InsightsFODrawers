// Phase 8 (guided setup part 2, saving, editing, NXT-78516/78517): click-through checks, then screenshots to
// docs/goals/screenshots/phase8/. Usage: npx vite --port 5199 --strictPort, then node docs/goals/tools/screenshots-phase8.mjs
// (The Phase 7 set is re-saved with: node docs/goals/tools/screenshots-phase7.mjs docs/goals/screenshots/phase8)
import { openInsights } from './cdp.mjs';

const OUT = process.argv[2] ?? 'docs/goals/screenshots/phase8';
const { evalJs, waitFor, step, metrics, key, fullShot, fullShotOf, finish, sleep } = await openInsights(OUT);
const SETUP = '[data-goal-setup-open]';
const SCROLLER = `${SETUP} main > div.overflow-y-auto`;
const DRAWER = '[data-goal-details]';
const setupText = `document.querySelector('${SETUP}').innerText`;
const drawerText = `document.querySelector('${DRAWER}').innerText`;
const click = async expr => {
  await evalJs(`(${expr}).click()`);
  await sleep(150);
};
const btn = (scope, text, exact = false) => `[...document.querySelectorAll('${scope} button')].find(b => ${exact ? `b.innerText.trim() === ${JSON.stringify(text)}` : `b.innerText.trim().startsWith(${JSON.stringify(text)})`})`;
const radioCard = text => `[...document.querySelectorAll('${SETUP} label')].find(l => l.innerText.trim().startsWith(${JSON.stringify(text)})).querySelector('input')`;
const next = () => click(btn(SETUP, 'Next', true));
const rail = title => click(`[...document.querySelectorAll('${SETUP} nav button')].find(b => b.innerText.startsWith(${JSON.stringify(title)}))`);
/** Types into a React-controlled input or textarea. */
const type = async (selector, value) => {
  await evalJs(`(() => { const el = ${selector}; const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(150);
};
const targetInput = `document.querySelector('${SETUP} input[inputmode=decimal]')`;
const pickSites = async names => {
  await click(`[...document.querySelectorAll('${SETUP} main button')].find(b => /Choose sites|Schools|Elementary|High|Roosevelt|Lincoln/.test(b.innerText))`);
  await waitFor(`[...document.querySelectorAll('button')].some(b => b.innerText === 'Apply')`, 'site menu');
  // The newest (portaled) menu is last in the document; the dashboard behind also shows "All Schools".
  await click(`[...document.querySelectorAll('button')].filter(b => b.innerText === 'Clear').at(-1)`);
  for (const n of names) await click(`[...document.querySelectorAll('span')].filter(s => s.innerText === ${JSON.stringify(n)}).at(-1).parentElement`);
  await click(`[...document.querySelectorAll('button')].filter(b => b.innerText === 'Apply').at(-1)`);
  await waitFor(`!${setupText}.includes('Choose sites')`, 'sites applied');
};
const openSetup = async () => {
  await evalJs(`[...$dlg().querySelectorAll('button')].find(b => b.innerText.trim() === 'Add Goal').click()`);
  await waitFor(`document.querySelector('${SETUP}')`, 'setup');
};
const discard = async () => {
  await click(btn(SETUP, 'Cancel', true));
  await click(btn(SETUP, 'Discard', true));
  await waitFor(`!document.querySelector('${SETUP}')`, 'setup closed');
};
const kpi = name => click(`[...document.querySelectorAll('${SETUP} button[aria-pressed]')].find(b => b.innerText.startsWith(${JSON.stringify(name)}))`);

await metrics(1440, 1000);
await step('open Goals', async () => {
  await evalJs(`document.querySelector('button[aria-label=Goals]').click()`);
  await waitFor(`$cards().length === 14`, 'cards');
});

await step('step 6, G1 scenario: Lunch, All Sites, Combined, final result in May', async () => {
  await openSetup();
  await kpi('Lunch');
  await next();
  await pickSites(['All Schools']);
  await next();
  await click(radioCard('Combined'));
  await next();
  await click(btn(SETUP, 'Full school year'));
  await next();
  await click(radioCard('Final result'));
  await click(radioCard('The last month of the goal'));
  await next();
  await type(targetInput, '30');
  await waitFor(`${setupText}.includes("Last school year's Lunch participation across All Sites was 29.4% (Aug 18, 2025 – May 29, 2026).")`, 'baseline sentence');
  await waitFor(`${setupText}.includes('+0.6 pts from 29.4% to 30%')`, 'helper');
});
await fullShotOf('setup-step6-g1-combined-1440.png', 1440, SCROLLER);
await step('discard G1 scenario', discard);

await step('step 6, G2 scenario: 5 elementary sites, Individual, monthly', async () => {
  await openSetup();
  await kpi('Lunch');
  await next();
  await pickSites(['Lincoln Elementary', 'Jefferson Elementary', 'Monroe Elementary', 'Arbutus Elementary', 'Franklin Elementary']);
  await next();
  await click(radioCard('Individual'));
  await next();
  await click(btn(SETUP, 'Full school year'));
  await next();
  await click(radioCard('Recurring interval'));
  await click(btn(SETUP, 'Monthly', true));
  await next();
  // Phase 10 review: an Individual goal sets a target per site; "Set all to" fills every row.
  await type(targetInput, '60');
  await click(btn(SETUP, 'Apply to all sites'));
  await waitFor(`${setupText}.includes("Each site's baseline") && ${setupText}.includes('Sites start between 57.2% and 63.1%; 2 sites start below their targets.')`, 'site table');
});
await fullShotOf('setup-step6-g2-individual-1440.png', 1440, SCROLLER);
await step('discard G2 scenario', discard);

// Phase 9 review: SY 2027–28 now uses SY 2026–27 to date ("Baseline unavailable" only when there's no data at all).
await step('A new goal starts in the year the page shows; SY 2027–28 baseline uses SY 2026–27 to date', async () => {
  await evalJs(`$setVal($dlg().querySelector('select'), '2027')`);
  await waitFor(`$cards().length === 1`, 'SY 2027–28');
  await openSetup();
  await kpi('Lunch');
  await next();
  await pickSites(['Lincoln Elementary']);
  await next();
  if ((await evalJs(`document.querySelector('${SETUP} main select').value`)) !== '2027') throw new Error('year not defaulted');
  await click(btn(SETUP, 'Full school year'));
  await next();
  await click(radioCard('Final result'));
  await click(radioCard('The whole goal period'));
  await next();
  await waitFor(`${setupText}.includes('SY 2026–27 is still in progress; results through Dec 8 are used.')`, 'to date');
});
await fullShotOf('setup-step6-unavailable-sy2027-1440.png', 1440, SCROLLER);
await step('back to SY 2026–27', async () => {
  await discard();
  await evalJs(`$setVal($dlg().querySelector('select'), '2026')`);
  await waitFor(`$cards().length === 14`, 'SY 2026–27');
});

await step('G4 scenario through step 7', async () => {
  await openSetup();
  await kpi('Revenue');
  await next();
  await pickSites(['Roosevelt High']);
  await next();
  await click(btn(SETUP, 'First semester'));
  await next();
  await click(radioCard('Recurring interval'));
  await click(btn(SETUP, 'Weekly', true));
  await next();
  await click(btn(SETUP, 'Same dates last year'));
  await type(targetInput, '1000');
  await waitFor(`${setupText}.includes('+$60 per week (+6.4%)') && ${setupText}.includes('$940 per week')`, 'G4 helper');
  await next();
  await click(radioCard('At least'));
  await waitFor(`${setupText}.includes('= 15 of 18 eligible weeks')`, 'requirement count');
});
await fullShotOf('setup-step7-g4-1440.png', 1440, SCROLLER);
await step('step 8: Activate without a purpose lists what is missing', async () => {
  await next();
  await click(btn(SETUP, 'Activate Goal', true));
  await waitFor(`${setupText}.includes('Finish these before activating:') && ${setupText}.includes('Purpose (required to activate)')`, 'missing list');
});
await fullShotOf('setup-step8-missing-1440.png', 1440, SCROLLER);
await step('step 8 review with a purpose', async () => {
  await type(`document.querySelector('${SETUP} textarea')`, 'Keep weekly revenue steady after the new grab-and-go line opened.');
  await waitFor(`!${setupText}.includes('Finish these before activating:')`, 'missing cleared');
  for (const s of ['How it will be evaluated', 'Each week is checked against at least $1,000 per week.', 'Activating makes this goal Active now.', 'Change']) if (!(await evalJs(`${setupText}.includes(${JSON.stringify(s)})`))) throw new Error('missing: ' + s);
});
await fullShotOf('setup-step8-review-g4-1440.png', 1440, SCROLLER);
await step('Activate: setup closes, the new card appears, toast offers View', async () => {
  await click(btn(SETUP, 'Activate Goal', true));
  await waitFor(`!document.querySelector('${SETUP}')`, 'setup closed', 4000);
  await waitFor(`document.body.innerText.includes('Goal activated')`, 'toast');
  // Phase 9 review: G4's dates began in August, so the new goal is evaluating, not "No results yet".
  await waitFor(`$cards().length === 15 && $card('Evaluating results since Aug 17')`, 'new card');
  await click(`[...document.querySelectorAll('button')].find(b => b.innerText.trim() === 'View')`);
  await waitFor(`document.querySelector('${DRAWER}')?.getAttribute('aria-hidden') === 'false' && ${drawerText}.includes('Results since Aug 17, 2026 are being evaluated.')`, 'drawer');
  await sleep(400);
});
await fullShotOf('drawer-new-goal-no-results-1440.png', 1440, '[data-goal-details-body]');
await step('close drawer', async () => {
  await key('Escape', 'Escape', 27);
  await sleep(400);
});
await fullShot('grid-with-new-goal-1440.png', 1440);

await step('Edit G4: opens at Review; lower the target to $950', async () => {
  await click(`$card('Roosevelt High').querySelector('button[aria-haspopup=menu]')`);
  await click(`[...document.querySelectorAll('[role=menuitem]')].find(b => b.innerText === 'Edit')`);
  await waitFor(`document.querySelector('${SETUP}') && ${setupText}.includes('Edit goal') && ${setupText}.includes('This goal is active.')`, 'edit');
  if ((await evalJs(`document.querySelector('${SETUP} h3').innerText`)) !== 'Why is this goal important?') throw new Error('not at review');
  await rail('Baseline & target');
  await type(targetInput, '950');
  await rail('Purpose & review');
  await waitFor(`${setupText}.includes('At least $950 per week')`, 'chip');
});
await fullShotOf('edit-g4-review-1440.png', 1440, SCROLLER);
await step('Save changes asks to confirm the revision', async () => {
  await click(btn(SETUP, 'Save changes', true));
  await waitFor(`${setupText}.includes('Save this revision?') && ${setupText}.includes('Target: At least $1,000 per week → At least $950 per week')`, 'dialog');
});
await fullShotOf('edit-g4-revision-dialog-1440.png', 1440, SCROLLER);
await step('Confirm: G4 shows Revised; drawer has Original vs Current and History', async () => {
  await click(btn(SETUP, 'Save revision', true));
  await waitFor(`!document.querySelector('${SETUP}')`, 'closed', 4000);
  await waitFor(`$card('Roosevelt High').innerText.includes('Revised') && $card('Roosevelt High').innerText.includes('at least $950 per week')`, 'card revised');
  await evalJs(`document.querySelector('[data-goal-statement="G4"]').click()`);
  await waitFor(`document.querySelector('${DRAWER}')?.getAttribute('aria-hidden') === 'false'`, 'drawer');
  await sleep(400);
  const toggle = t => `[...document.querySelectorAll('${DRAWER} section[aria-label="${t}"] button[aria-expanded]')][0]`;
  await click(toggle('Original vs Current'));
  await click(toggle('History'));
  await waitFor(`${drawerText}.includes('At least $1,000 per week') && ${drawerText}.includes('Demo Admin')`, 'ovc and history');
});
await fullShotOf('edit-g4-drawer-after-1440.png', 1440, '[data-goal-details-body]');
await step('close drawer after edit', async () => {
  await key('Escape', 'Escape', 27);
  await sleep(400);
});
await fullShot('edit-g4-card-after-1440.png', 1440);

finish();
