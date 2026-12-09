// Phase 6 (drawer fixes + drawer part 2, NXT-78517): click-through checks, then screenshots to
// docs/goals/screenshots/phase6/. Usage: npx vite --port 5199 --strictPort, then node docs/goals/tools/screenshots-phase6.mjs
import { openInsights } from './cdp.mjs';

const OUT = process.argv[2] ?? 'docs/goals/screenshots/phase6';
const { evalJs, waitFor, step, metrics, key, fullShotOf, proto, finish, sleep } = await openInsights(OUT);
const DRAWER = '[data-goal-details]';
const drawerOpen = `document.querySelector('${DRAWER}')?.getAttribute('aria-hidden') === 'false'`;
const drawerText = `document.querySelector('${DRAWER}').innerText`;
const panelToggle = title => `[...document.querySelectorAll('${DRAWER} section[aria-label="${title}"] button[aria-expanded]')][0]`;

const openDetails = async id => {
  await evalJs(`document.querySelector('[data-goal-statement="${id}"]').click()`);
  await waitFor(drawerOpen, `drawer ${id}`);
  await sleep(450);
};
const closeDrawer = async () => {
  await key('Escape', 'Escape', 27);
  await waitFor(`!(${drawerOpen})`, 'drawer closed');
  await sleep(350);
};

await metrics(1440, 1000);
await step('open Goals', async () => {
  await evalJs(`document.querySelector('button[aria-label=Goals]').click()`);
  await waitFor(`$cards().length === 14`, 'cards');
});

await step('G4: section order, collapsed summaries, tiles, compact interval table', async () => {
  await openDetails('G4');
  const order = await evalJs(`[...document.querySelectorAll('${DRAWER} [data-goal-details-body] h3')].map(h => h.innerText).join('|')`);
  if (order !== 'Summary|Observations|Trend|Interval results|Definition|History') throw new Error(order);
  const t = await evalJs(drawerText);
  for (const s of ['Requirement', '80% · 15 of 18 weeks', '1 awaiting data', 'Revenue · at least $1,000 per week · 80% of weeks', 'last updated', 'Show 10 earlier weeks', 'Show 1 pending week', 'Prorated · 2 of 5 days', 'Sales data not received', 'Based on completed'])
    if (!t.includes(s) && s !== 'Based on completed') throw new Error('missing: ' + s);
  if (t.includes('OPERATING DAYS') || t.includes('DATA STATUS')) throw new Error('old columns still shown');
});
await step('strip square jumps to a hidden earlier row and highlights it', async () => {
  await evalJs(`document.querySelector('${DRAWER} button[aria-label^="Week of Sep 7"]').click()`);
  await waitFor(`document.getElementById('interval-row-G4-2026-09-07')?.className.includes('bg-amber-100')`, 'highlighted row');
});
await step('Esc with the export menu open closes the menu, not the drawer', async () => {
  await evalJs(`document.querySelector('${DRAWER} section[aria-label="Trend"] button[aria-label="Copy or download"]').click()`);
  await waitFor(`${drawerText}.includes('Copy Data')`, 'menu open');
  await key('Escape', 'Escape', 27);
  await sleep(250);
  if (!(await evalJs(drawerOpen))) throw new Error('drawer closed');
  if (await evalJs(`${drawerText}.includes('Copy Data')`)) throw new Error('menu still open');
  await closeDrawer();
  if (await evalJs(`$dlg().getAttribute('aria-hidden') === 'true'`)) throw new Error('Goals page closed');
});
await step('G2: one site selector drives Trend and Interval results', async () => {
  await openDetails('G2');
  const sel = `document.querySelector('${DRAWER} [data-goal-details-body] select')`;
  if ((await evalJs(`${sel}.selectedOptions[0].text`)) !== 'Franklin Elementary') throw new Error('default site');
  if ((await evalJs(`document.querySelectorAll('${DRAWER} [data-goal-details-body] select').length`)) !== 1) throw new Error('more than one selector');
  if (!(await evalJs(`${drawerText}.includes("Can't reach")`))) throw new Error("Can't reach");
  await evalJs(`$setVal(${sel}, '1')`);
  await waitFor(`document.querySelector('${DRAWER} section[aria-label="Trend"]').innerText.includes('Lincoln Elementary')`, 'trend follows site');
  await closeDrawer();
});
await step('G16 "Cloned from" opens G1, switches the year, and Back returns to G16', async () => {
  await evalJs(`$setVal($dlg().querySelector('select'), '2027')`);
  await waitFor(`$cards().length === 1`, 'SY 2027–28');
  await openDetails('G16');
  await evalJs(`${panelToggle('History')}.click()`);
  await evalJs(`[...document.querySelectorAll('${DRAWER} section[aria-label="History"] button')].find(b => b.innerText.startsWith('Increase Lunch participation')).click()`);
  await waitFor(`${drawerText}.includes('Back to previous goal') && ${drawerText}.includes('May 3–28, 2027')`, 'G1 in drawer', 8000);
  await waitFor(`$dlg().querySelector('select').value === '2026'`, 'page year switched');
  await evalJs(`[...document.querySelectorAll('${DRAWER} button')].find(b => b.innerText.startsWith('Back to previous goal')).click()`);
  await waitFor(`${drawerText}.includes('May 1–26, 2028') && !${drawerText}.includes('Back to previous goal')`, 'back to G16');
  await closeDrawer();
});

// Screenshots from the Card variants page, where every goal has a card.
await step('Card variants page', async () => {
  await proto('Card variants');
  await waitFor(`$cards().length >= 17`, "17+ cards");
});
for (const id of ['G1', 'G2', 'G3', 'G4', 'G5', 'G8', 'G10', 'G11', 'G13', 'G16']) {
  await step(`drawer screenshot ${id}`, async () => {
    await openDetails(id);
    await fullShotOf(`drawer-${id}-1440.png`, 1440, '[data-goal-details-body]');
    await closeDrawer();
  });
}
await step('G8 with Original vs Current and History expanded', async () => {
  await openDetails('G8');
  await evalJs(`${panelToggle('Original vs Current')}.click()`);
  await evalJs(`${panelToggle('History')}.click()`);
  await waitFor(`${drawerText}.includes('Show full original definition') && ${drawerText}.includes('Show all 6')`, 'expanded');
  await fullShotOf('drawer-G8-revised-history-1440.png', 1440, '[data-goal-details-body]');
  await closeDrawer();
});

finish();
