// Phase 9 (setup fixes, Cancel NXT-78520, Clone NXT-78518, Bulk Update NXT-78519): click-through checks, then
// screenshots to docs/goals/screenshots/phase9/. Usage: npx vite --port 5199 --strictPort, then
// node docs/goals/tools/screenshots-phase9.mjs. Bulk Update runs before G4 is cancelled (a cancelled goal can't be updated).
import { openInsights } from './cdp.mjs';

const OUT = process.argv[2] ?? 'docs/goals/screenshots/phase9';
const { evalJs, waitFor, step, metrics, key, fullShot, fullShotOf, finish, sleep } = await openInsights(OUT);
const SETUP = '[data-goal-setup-open]';
const SCROLLER = `${SETUP} main > div.overflow-y-auto`;
const DRAWER = '[data-goal-details]';
const LAYER = '[data-goal-layer-open]';
const LAYER_SCROLLER = `${LAYER} > div.overflow-y-auto`;
const setupText = `document.querySelector('${SETUP}').innerText`;
const drawerText = `document.querySelector('${DRAWER}').innerText`;
const layerText = `document.querySelector('${LAYER}').innerText`;
const click = async expr => {
  await evalJs(`(${expr}).click()`);
  await sleep(150);
};
const btn = (scope, text, exact = false) => `[...document.querySelectorAll('${scope} button')].find(b => ${exact ? `b.innerText.trim() === ${JSON.stringify(text)}` : `b.innerText.trim().startsWith(${JSON.stringify(text)})`})`;
const radioCard = text => `[...document.querySelectorAll('${SETUP} label')].find(l => l.innerText.trim().startsWith(${JSON.stringify(text)})).querySelector('input')`;
const next = () => click(btn(SETUP, 'Next', true));
const type = async (selector, value) => {
  await evalJs(`(() => { const el = ${selector}; const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(150);
};
const targetInput = `document.querySelector('${SETUP} input[inputmode=decimal]')`;
const pickSites = async names => {
  await click(`[...document.querySelectorAll('${SETUP} main button')].find(b => /Choose sites|Schools|Elementary|High|Roosevelt|Lincoln/.test(b.innerText))`);
  await waitFor(`[...document.querySelectorAll('button')].some(b => b.innerText === 'Apply')`, 'site menu');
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
  if (await evalJs(`!!${btn(SETUP, 'Discard', true)}`)) await click(btn(SETUP, 'Discard', true));
  await waitFor(`!document.querySelector('${SETUP}')`, 'setup closed');
};
const kpi = name => click(`[...document.querySelectorAll('${SETUP} button[aria-pressed]')].find(b => b.innerText.startsWith(${JSON.stringify(name)}))`);
const cardOf = id => `document.querySelector('[data-goal-statement="${id}"]').closest('article')`;
const menuAction = async (id, label) => {
  await click(`${cardOf(id)}.querySelector('button[aria-haspopup=menu]')`);
  await click(`[...document.querySelectorAll('[role=menuitem]')].find(b => b.innerText === ${JSON.stringify(label)})`);
};
const setYear = async (year, count) => {
  await evalJs(`$setVal($dlg().querySelector('select'), '${year}')`);
  await waitFor(`$cards().length === ${count}`, `SY ${year}`);
};
const drawerOpen = `document.querySelector('${DRAWER}')?.getAttribute('aria-hidden') === 'false'`;

await metrics(1440, 1000);
await step('open Goals', async () => {
  await evalJs(`document.querySelector('button[aria-label=Goals]').click()`);
  await waitFor(`$cards().length === 14`, 'cards');
});

// ─── A. Setup fixes ───────────────────────────────────────────────────────────
await step('step 2 with one site: a single line; header has no close icon', async () => {
  await openSetup();
  if (await evalJs(`!!document.querySelector('${SETUP} button[aria-label="Close setup"]')`)) throw new Error('close icon still there');
  await kpi('Revenue');
  await next();
  await pickSites(['Roosevelt High']);
  await waitFor(`${setupText}.includes('1 site · Roosevelt High') && !document.querySelector('${SETUP} main ul')`, 'one line');
});
await fullShotOf('setup-step2-one-site-1440.png', 1440, SCROLLER);
await step('step 5: Site scope shows the skipped style (dash, not clickable); hint points past this step', async () => {
  await next();
  await click(btn(SETUP, 'First semester'));
  await next();
  await click(radioCard('Recurring interval'));
  await click(btn(SETUP, 'Weekly', true));
  const scope = `[...document.querySelectorAll('${SETUP} nav button')].find(b => b.innerText.startsWith('Site scope'))`;
  if (!(await evalJs(`${scope}.disabled && !!${scope}.querySelector('[aria-label="Not needed"]')`))) throw new Error('skipped style');
  await waitFor(`${setupText}.includes('…set the target next')`, 'hint');
});
await fullShotOf('setup-step5-skipped-step-1440.png', 1440, SCROLLER);
await step('step 7: both options show their count', async () => {
  await next();
  if (!(await evalJs(`${setupText}.includes('Value per week')`))) throw new Error('Value label');
  await type(targetInput, '1000');
  await next();
  await waitFor(`${setupText}.includes('= 18 of 18 eligible weeks') && ${setupText}.includes('= 15 of 18 eligible weeks')`, 'counts');
});
await fullShotOf('setup-step7-counts-1440.png', 1440, SCROLLER);
await step('step 8: Save Draft only in the footer; Change links in one column', async () => {
  await next();
  const headerDraft = await evalJs(`[...document.querySelectorAll('${SETUP} > div:first-child button')].some(b => b.innerText.trim() === 'Save Draft')`);
  if (headerDraft) throw new Error('Save Draft in header on review');
  await discard();
});

await step('A past-ended goal (SY 2025–26 First semester) activated: Evaluating results…', async () => {
  await setYear(2025, 2);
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
  await type(targetInput, '1000');
  await next();
  await next();
  await type(`document.querySelector('${SETUP} textarea')`, 'Look back at last fall’s revenue after the menu change.');
  await waitFor(`${setupText}.includes('This goal has already ended')`, 'outcome line');
  await click(btn(SETUP, 'Activate Goal', true));
  await waitFor(`!document.querySelector('${SETUP}')`, 'setup closed', 4000);
  await waitFor(`document.body.innerText.includes('Goal activated. Results are being evaluated.')`, 'toast');
  await waitFor(`$cards().length === 3 && $card('Evaluating results…')`, 'card');
  const card = await evalJs(`$card('Evaluating results…').innerText`);
  if (!card.includes('Evaluating') || !card.includes('Ended Dec 19, 2025') || card.includes('Active')) throw new Error('card: ' + card);
});
await fullShot('ended-goal-card-1440.png', 1440);
await step('its drawer explains it', async () => {
  await click(`$card('Evaluating results…').querySelector('[data-goal-statement]')`);
  await waitFor(`${drawerOpen} && ${drawerText}.includes('This goal ended before it was activated. Results are being evaluated.')`, 'drawer');
  await sleep(400);
});
await fullShotOf('ended-goal-drawer-1440.png', 1440, '[data-goal-details-body]');
await step('back to SY 2026–27', async () => {
  await key('Escape', 'Escape', 27);
  await sleep(400);
  await setYear(2026, 14);
});

// ─── E. Bulk Update (before G4 is cancelled) ──────────────────────────────────
await step('select G1, G2, G4, G6, G11 and open Bulk Update', async () => {
  await click(`$btn('Edit')`);
  for (const id of ['G1', 'G2', 'G4', 'G6', 'G11']) await click(`${cardOf(id)}.querySelector('input[type=checkbox]')`);
  await click(`[...$dlg().querySelectorAll('button')].find(b => b.innerText.startsWith('Update targets'))`);
  await waitFor(`document.querySelector('${LAYER}') && ${layerText}.includes('Update targets')`, 'layer');
  await click(btn(LAYER, "2 goals can't be updated"));
  await waitFor(`${layerText}.includes("Completed goals can't be updated") && ${layerText}.includes('Range targets must be edited individually')`, 'ineligible');
  await waitFor(`${layerText}.includes('Which targets do you want to update?') && ${layerText}.includes('Percentages (%) · 2') && ${layerText}.includes('Dollars ($) · 1')`, 'groups');
  await waitFor(`${layerText}.includes('30% → 31% (+1 pt)')`, 'example');
});
await fullShotOf('bulk-ineligible-and-groups-1440.png', 1440, LAYER_SCROLLER);
await step('% preview: +1 pt', async () => {
  await click(btn(LAYER, "2 goals can't be updated"));
  await waitFor(`${layerText}.includes('At least 31%') && ${layerText}.includes('At least 61%') && ${layerText}.includes('Update 2 targets')`, 'preview');
  await waitFor(`${layerText}.includes('2 active goals will be revised')`, 'note');
});
await fullShotOf('bulk-percent-preview-1440.png', 1440, LAYER_SCROLLER);
await step('$ preview: +10%', async () => {
  await click(btn(LAYER, 'Dollars ($) · 1'));
  await waitFor(`${layerText}.includes('$1,000 → $1,100 (+10%)') && ${layerText}.includes('At least $1,100') && ${layerText}.includes('Update 1 target')`, '$ preview');
});
await fullShotOf('bulk-dollar-preview-1440.png', 1440, LAYER_SCROLLER);
await step('% update with a simulated failure: G1 updated, G2 failed', async () => {
  await click(btn(LAYER, 'Percentages (%) · 2'));
  await click(`[...document.querySelectorAll('${LAYER} label')].find(l => l.innerText.includes('Simulate a bulk failure')).querySelector('input')`);
  await click(btn(LAYER, 'Update 2 targets', true));
  await waitFor(`${layerText}.includes('1 target updated, 1 failed') && ${layerText}.includes('This goal changed after you previewed it. Review it again.')`, 'results', 4000);
});
await fullShotOf('bulk-results-failure-1440.png', 1440, LAYER_SCROLLER);
await step('close: selection stays on with the failed goal selected; G1 shows Revised', async () => {
  await click(btn(LAYER, 'Close', true));
  await waitFor(`!document.querySelector('${LAYER}')`, 'closed');
  await waitFor(`$t().includes('1 selected') && ${cardOf('G2')}.querySelector('input[type=checkbox]').checked`, 'G2 still selected');
  await waitFor(`${cardOf('G1')}.innerText.includes('Revised') && ${cardOf('G1')}.innerText.includes('at least 31%')`, 'G1 revised');
  await click(`$btn('Done')`);
});

// ─── C. Single clone ──────────────────────────────────────────────────────────
await step('Clone G2 from its menu: opens at Review with the banner', async () => {
  await menuAction('G2', 'Clone');
  await waitFor(`document.querySelector('${SETUP}') && ${setupText}.includes('Clone goal') && ${setupText}.includes('Copied from:')`, 'clone setup');
  if ((await evalJs(`document.querySelector('${SETUP} h3').innerText`)) !== 'Why is this goal important?') throw new Error('not at review');
  const notDone = await evalJs(`[...document.querySelectorAll('${SETUP} nav button')].filter(b => !b.disabled && !b.querySelector('[aria-label=Done]') && b.getAttribute('aria-current') !== 'step').map(b => b.innerText)`);
  if (notDone.length) throw new Error('steps not complete: ' + notDone.join(' | '));
});
await fullShotOf('clone-g2-review-1440.png', 1440, SCROLLER);
await step('close the copy', discard);

// ─── D. Clone All ─────────────────────────────────────────────────────────────
await step('Clone All SY 2026–27 → SY 2027–28: the review table', async () => {
  // Phase 10 review: Clone all goals is under More in the edit bar.
  await click(`$btn('Edit')`);
  await click(`[...$dlg().querySelectorAll('button')].find(b => b.getAttribute('aria-label') === 'More edit actions')`);
  await click(`[...document.querySelectorAll('[role=menuitem]')].find(b => b.innerText === 'Clone all goals in SY 2026–27')`);
  await waitFor(`document.querySelector('${LAYER}') && ${layerText}.includes('Clone goals')`, 'layer');
  if ((await evalJs(`document.querySelector('${LAYER} select').value`)) !== '2027') throw new Error('default year');
  await waitFor(`${layerText}.includes('8 ready · 5 need review · 1 incomplete')`, 'summary');
  await waitFor(`${layerText}.includes('First semester · was Aug 17 – Dec 18, 2026') && ${layerText}.includes('Custom dates need review') && ${layerText}.includes('SY 2026–27 to date')`, 'rows');
});
await fullShotOf('clone-all-review-1440.png', 1440, LAYER_SCROLLER);
await step('Activate All asks to confirm', async () => {
  await click(btn(LAYER, 'Activate All', true));
  await waitFor(`document.body.innerText.includes('Activate 8 ready goals. 6 will be saved as drafts to finish later.')`, 'confirm');
});
await fullShotOf('clone-all-confirm-1440.png', 1440, LAYER_SCROLLER);
await step('the result screen', async () => {
  await click(`[...document.querySelectorAll('[role=dialog] button')].filter(b => b.innerText.trim() === 'Activate All').at(-1)`);
  await waitFor(`${layerText}.includes('14 goals created: 8 activated, 6 saved as drafts')`, 'results', 4000);
});
await fullShotOf('clone-all-results-1440.png', 1440, LAYER_SCROLLER);
await step('Close shows SY 2027–28 with the copies', async () => {
  await click(btn(LAYER, 'Close', true));
  await waitFor(`!document.querySelector('${LAYER}') && $dlg().querySelector('select').value === '2027' && $cards().length === 15`, 'SY 2027–28');
  await click(`$btn('Done')`);
  await setYear(2026, 14);
});

// ─── B. Cancel ────────────────────────────────────────────────────────────────
await step('Clone from the drawer header opens the setup above the drawer', async () => {
  await click(`document.querySelector('[data-goal-statement="G4"]')`);
  await waitFor(drawerOpen, 'drawer');
  await sleep(300);
  await click(btn(DRAWER, 'Clone', true));
  await waitFor(`document.querySelector('${SETUP}')`, 'setup');
  // What's on top at the right edge (where the drawer is) must be the setup.
  if (!(await evalJs(`!!document.elementFromPoint(window.innerWidth - 40, 300)?.closest('${SETUP}')`))) throw new Error('setup is behind the drawer');
  await discard();
  if (!(await evalJs(drawerOpen))) throw new Error('drawer closed');
});
await step('Cancel G4 from the drawer: the dialog', async () => {
  await click(btn(DRAWER, 'Cancel Goal', true));
  await waitFor(`document.body.innerText.includes('Cancel this goal?') && document.body.innerText.includes('Evaluation stops today.')`, 'dialog');
  await type(`[...document.querySelectorAll('[role=dialog] textarea')].at(-1)`, 'Grab-and-go line closed for the remodel.');
  if (!(await evalJs(`document.elementFromPoint(window.innerWidth / 2 + 150, window.innerHeight / 2)?.closest('[role=dialog]')?.innerText.includes('Cancel this goal?')`))) throw new Error('dialog is covered');
});
await fullShot('cancel-dialog-g4-1440.png', 1440, '[data-goal-details-body]');
await step('Escape dismisses only the dialog and changes nothing', async () => {
  await key('Escape', 'Escape', 27);
  await sleep(200);
  if (await evalJs(`document.body.innerText.includes('Cancel this goal?')`)) throw new Error('dialog still open');
  if (!(await evalJs(drawerOpen))) throw new Error('drawer closed too');
  if (await evalJs(`${drawerText}.includes('Cancelled')`)) throw new Error('changed');
});
await step('Confirm: the drawer stays open on the cancelled goal; toast', async () => {
  await click(btn(DRAWER, 'Cancel Goal', true));
  await type(`[...document.querySelectorAll('[role=dialog] textarea')].at(-1)`, 'Grab-and-go line closed for the remodel.');
  await click(`[...document.querySelectorAll('[role=dialog] button')].find(b => b.innerText.trim() === 'Cancel goal')`);
  await waitFor(`document.body.innerText.includes('Goal cancelled.')`, 'toast', 4000);
  await waitFor(`${drawerOpen} && ${drawerText}.includes('Cancelled Dec 9, 2026') && !${drawerText}.includes('Cancel Goal')`, 'drawer updated');
  const toggle = t => `[...document.querySelectorAll('${DRAWER} section[aria-label="${t}"] button[aria-expanded]')][0]`;
  await click(toggle('History'));
  await waitFor(`${drawerText}.includes('Grab-and-go line closed for the remodel.')`, 'history');
  await sleep(300);
});
await fullShotOf('cancel-g4-drawer-after-1440.png', 1440, '[data-goal-details-body]');
await step('G4 card after cancelling', async () => {
  await key('Escape', 'Escape', 27);
  await sleep(400);
  await waitFor(`${cardOf('G4')}.innerText.includes('Cancelled Dec 9, 2026') && ${cardOf('G4')}.innerText.includes('Reason: Grab-and-go line closed')`, 'card');
});
await fullShot('cancel-g4-card-after-1440.png', 1440);

finish();
