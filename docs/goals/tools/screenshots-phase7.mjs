// Phase 7 (drawer fixes + guided setup part 1, NXT-78516/78517): click-through checks, then screenshots to
// docs/goals/screenshots/phase7/. Usage: npx vite --port 5199 --strictPort, then node docs/goals/tools/screenshots-phase7.mjs
import { openInsights } from './cdp.mjs';

const OUT = process.argv[2] ?? 'docs/goals/screenshots/phase7';
const { evalJs, waitFor, step, metrics, key, fullShotOf, proto, finish, sleep } = await openInsights(OUT);
const SETUP = '[data-goal-setup-open]';
const SCROLLER = `${SETUP} main > div.overflow-y-auto`;
const setupText = `document.querySelector('${SETUP}').innerText`;
const setupBtn = text => `[...document.querySelectorAll('${SETUP} button')].find(b => b.innerText.trim().startsWith(${JSON.stringify(text)}))`;
const click = async expr => {
  await evalJs(`(${expr}).click()`);
  await sleep(150);
};
// Exact match: the dates step also has a "Next month" preset.
const next = () => click(`[...document.querySelectorAll('${SETUP} button')].find(b => b.innerText.trim() === 'Next')`);
const heading = () => evalJs(`document.querySelector('${SETUP} h3').innerText`);
/** Picks sites in DemoSchoolSelector (the menu is portaled to the body). */
const pickSites = async names => {
  // The picker's trigger, inside the step content (the rail also says "Roosevelt High").
  await click(`[...document.querySelectorAll('${SETUP} main button')].find(b => b.innerText.includes('Choose sites') || b.innerText.includes('Roosevelt') || b.innerText.includes('Schools') || b.innerText.includes('Elementary'))`);
  await waitFor(`[...document.querySelectorAll('button')].some(b => b.innerText === 'Apply')`, 'site menu');
  await click(`[...document.querySelectorAll('button')].find(b => b.innerText === 'Clear')`);
  for (const n of names) await click(`[...document.querySelectorAll('span')].find(s => s.innerText === ${JSON.stringify(n)}).parentElement`);
  await click(`[...document.querySelectorAll('button')].find(b => b.innerText === 'Apply')`);
};

await metrics(1440, 1000);
await step('open Goals; Add Goal opens the setup', async () => {
  await evalJs(`document.querySelector('button[aria-label=Goals]').click()`);
  await waitFor(`$cards().length === 14`, 'cards');
  await evalJs(`[...$dlg().querySelectorAll('button')].find(b => b.innerText.trim() === 'Add Goal').click()`);
  await waitFor(`document.querySelector('${SETUP}')`, 'setup');
  if (!(await evalJs(`${setupText}.includes('New goal')`))) throw new Error('title');
});
await step('Next on an empty step shows an inline error', async () => {
  await next();
  await waitFor(`${setupText}.includes('Choose what to measure.')`, 'error');
  if ((await heading()) !== 'What do you want to measure?') throw new Error('moved on');
});
await step('step 1: Revenue', async () => {
  await click(`[...document.querySelectorAll('${SETUP} button[aria-pressed]')].find(b => b.innerText.startsWith('Revenue'))`);
  await waitFor(`${setupText}.includes('…choose sites next')`, 'statement hint');
});
await fullShotOf('setup-step1-measure-1440.png', 1440, SCROLLER);
await step('step 2: Roosevelt High; step 3 is skipped for one site', async () => {
  await next();
  await pickSites(['Roosevelt High']);
  await waitFor(`${setupText}.includes('1 site · Roosevelt High')`, 'resolved list');
  if (!(await evalJs(`${setupText}.includes('Not needed for one site')`))) throw new Error('scope summary');
});
await fullShotOf('setup-step2-sites-1440.png', 1440, SCROLLER);
await step('step 4: First semester', async () => {
  await next();
  if ((await heading()) !== 'When does this goal run?') throw new Error('scope not skipped');
  await click(setupBtn('First semester'));
  await waitFor(`${setupText}.includes('Results already recorded since Aug 17 will count toward this goal.')`, 'past-start note');
});
await fullShotOf('setup-step4-dates-1440.png', 1440, SCROLLER);
await step('step 5: recurring weekly shows the calendar preview', async () => {
  await next();
  await click(`[...document.querySelectorAll('${SETUP} label')].find(l => l.innerText.startsWith('Recurring interval')).querySelector('input')`);
  await click(setupBtn('Weekly'));
  await waitFor(`${setupText}.includes('18 weeks · 2 short weeks will have prorated targets')`, 'preview');
  await waitFor(`${setupText}.includes('Revenue every week during Aug 17 – Dec 18, 2026 at Roosevelt High')`, 'statement');
});
await fullShotOf('setup-step5-pattern-1440.png', 1440, SCROLLER);

await step('step 3 with 5 elementary sites', async () => {
  await click(`[...document.querySelectorAll('${SETUP} nav button')].find(b => b.innerText.startsWith('Sites'))`);
  await pickSites(['Lincoln Elementary', 'Jefferson Elementary', 'Monroe Elementary', 'Arbutus Elementary', 'Franklin Elementary']);
  await waitFor(`${setupText}.includes('5 sites · Selected Elementary Sites')`, '5 sites');
  await next();
  if ((await heading()) !== 'Should each site meet the target individually, or should the selected sites meet it together?') throw new Error(await heading());
  await click(`[...document.querySelectorAll('${SETUP} label')].find(l => l.innerText.startsWith('Combined')).querySelector('input')`);
});
await fullShotOf('setup-step3-scope-1440.png', 1440, SCROLLER);

await step('invalidation: a date change moves the custom window outside the goal', async () => {
  await click(`[...document.querySelectorAll('${SETUP} nav button')].find(b => b.innerText.startsWith("How it's measured"))`);
  await click(`[...document.querySelectorAll('${SETUP} label')].find(l => l.innerText.startsWith('Final result')).querySelector('input')`);
  await click(`[...document.querySelectorAll('${SETUP} label')].find(l => l.innerText.startsWith('A custom window')).querySelector('input')`);
  await click(`[...document.querySelectorAll('${SETUP} nav button')].find(b => b.innerText.startsWith('Dates'))`);
  await click(setupBtn('Second semester'));
  await waitFor(`${setupText}.includes('Needs review')`, 'rail warning');
  await click(`[...document.querySelectorAll('${SETUP} nav button')].find(b => b.innerText.startsWith("How it's measured"))`);
  await waitFor(`${setupText}.includes('Your date change moved this window outside the goal. Choose a new window.')`, 'banner');
});
await fullShotOf('setup-invalidation-banner-1440.png', 1440, SCROLLER);

await step('Cancel with changes asks before discarding; Esc keeps editing', async () => {
  await click(setupBtn('Cancel'));
  await waitFor(`${setupText}.includes('Discard this goal?') && ${setupText}.includes("Your answers won't be saved.")`, 'dialog');
});
await fullShotOf('setup-discard-dialog-1440.png', 1440, SCROLLER);
await step('Esc closes the dialog, then Discard closes the setup', async () => {
  await key('Escape', 'Escape', 27);
  await waitFor(`!${setupText}.includes('Discard this goal?')`, 'dialog closed');
  if (!(await evalJs(`!!document.querySelector('${SETUP}')`))) throw new Error('setup closed');
  await click(setupBtn('Cancel'));
  await click(`[...document.querySelectorAll('${SETUP} button')].find(b => b.innerText.trim() === 'Discard')`);
  await waitFor(`!document.querySelector('${SETUP}')`, 'setup closed');
  if (await evalJs(`$dlg().getAttribute('aria-hidden') === 'true'`)) throw new Error('Goals page closed');
});
await step('no warning when nothing changed', async () => {
  await evalJs(`[...$dlg().querySelectorAll('button')].find(b => b.innerText.trim() === 'Add Goal').click()`);
  await waitFor(`document.querySelector('${SETUP}')`, 'setup');
  await key('Escape', 'Escape', 27);
  await waitFor(`!document.querySelector('${SETUP}')`, 'closed without asking');
});
await step('Continue setup on G12 opens prefilled at step 5', async () => {
  await click(`[...$card('Eligible Not Participating').querySelectorAll('button')].find(b => b.innerText === 'Continue setup')`);
  await waitFor(`document.querySelector('${SETUP}')`, 'setup');
  if (!(await evalJs(`${setupText}.includes('Continue setup')`))) throw new Error('title');
  if ((await heading()) !== 'How should success be measured?') throw new Error(await heading());
  await key('Escape', 'Escape', 27);
  await waitFor(`!document.querySelector('${SETUP}')`, 'closed');
});

// Refreshed drawers (Card variants has every goal).
await proto('Card variants');
await waitFor(`$cards().length === 17`, '17 cards');
for (const id of ['G2', 'G8', 'G16']) {
  await step(`drawer screenshot ${id}`, async () => {
    await evalJs(`document.querySelector('[data-goal-statement="${id}"]').click()`);
    await waitFor(`document.querySelector('[data-goal-details]')?.getAttribute('aria-hidden') === 'false'`, 'drawer');
    await sleep(450);
    await fullShotOf(`drawer-${id}-1440.png`, 1440, '[data-goal-details-body]');
    await key('Escape', 'Escape', 27);
    await sleep(400);
  });
}

finish();
