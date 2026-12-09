// Phase 5 (card fixes + details drawer part 1, NXT-78517): click-through checks, then screenshots to
// docs/goals/screenshots/phase5/. Usage: npx vite --port 5199 --strictPort, then node docs/goals/tools/screenshots-phase5.mjs
import { openInsights } from './cdp.mjs';

const OUT = process.argv[2] ?? 'docs/goals/screenshots/phase5';
const { evalJs, waitFor, step, metrics, key, fullShot, fullShotOf, proto, finish, sleep } = await openInsights(OUT);
const DRAWER = '[data-goal-details]';
const drawerOpen = `document.querySelector('${DRAWER}')?.getAttribute('aria-hidden') === 'false'`;
const drawerText = `document.querySelector('${DRAWER}').innerText`;

await metrics(1440, 1000);
await step('open Goals; 14 cards render', async () => {
  await evalJs(`document.querySelector('button[aria-label=Goals]').click()`);
  await waitFor(`$cards().length === 14`, 'cards');
});
await step('card fixes: requirement lines, neutral gap wording, no outcome line, no needed line', async () => {
  const t = await evalJs(`$t()`);
  for (const s of ['2 more successful weeks needed · 3 weeks left', 'Every week must meet the target', 'Each site needs 8 of 10 months', '$1,850 over limit', '0.4 pts short of target', 'Beat target by 0.9 pts', 'Inside band', 'Reason: Snack program paused'])
    if (!t.includes(s)) throw new Error('missing: ' + s);
  for (const s of ['15 of 18 needed', 'Not achieved\\n', 'Unable to evaluate\\n', 'Cancelled Oct 15, 2026\\nReason']) if (t.includes(s.replace('\\n', '\n'))) throw new Error('still shown: ' + s);
  if (!(await evalJs(`!!$card('A La Carte').querySelector('[aria-label="Why this goal is Unable to Evaluate"]')`))) throw new Error('chip InfoTip');
  if (!(await evalJs(`!!$card('Roosevelt').querySelector('[aria-label="What the squares mean"]')`))) throw new Error('legend');
});

const openDetails = async id => {
  await evalJs(`document.querySelector('[data-goal-statement="${id}"]').click()`);
  await waitFor(drawerOpen, `drawer ${id}`);
  await sleep(350);
};
const closeWithEsc = async id => {
  await key('Escape', 'Escape', 27);
  await waitFor(`!(${drawerOpen})`, 'drawer closed');
  if (await evalJs(`$dlg().getAttribute('aria-hidden') === 'true'`)) throw new Error('Esc closed the Goals page');
  await waitFor(`document.activeElement?.dataset.goalStatement === '${id}'`, 'focus back on the card');
};

await step('drawer opens from the card, focus moves in, Esc closes only the drawer and focus returns to the card', async () => {
  await evalJs(`$dlg().querySelector('.overflow-y-auto').scrollTop = 300`);
  await openDetails('G4');
  if (!(await evalJs(`document.activeElement?.getAttribute('aria-label') === 'Close goal details'`))) throw new Error('focus not in drawer');
  const t = await evalJs(drawerText);
  for (const s of ['Weeks met', '13 of 15 (87%)', 'Data as of Dec 9, 2026', 'What are you measuring?', 'Interval results', 'Prorated', 'Show 1 pending week'])
    if (!t.includes(s)) throw new Error('missing: ' + s);
  if (t.includes('Sites breakdown')) throw new Error('single-site goal shows a sites breakdown');
  await closeWithEsc('G4');
  if ((await evalJs(`$dlg().querySelector('.overflow-y-auto').scrollTop`)) !== 300) throw new Error('scroll position lost');
});
await step('View details menu item opens the drawer', async () => {
  await evalJs(`$card('Inventory Value').querySelector('button[aria-haspopup=menu]').click()`);
  await evalJs(`[...document.querySelectorAll('[role=menuitem]')].find(b => b.innerText === 'View details').click()`);
  await waitFor(drawerOpen, 'drawer');
  await closeWithEsc('G10');
});
await step('G3 combined breakdown: Goal to date first; Oct shows Franklin as the largest negative contribution', async () => {
  await openDetails('G3');
  const sel = `[...document.querySelectorAll('${DRAWER} select')][0]`;
  if (!(await evalJs(`${sel}.selectedOptions[0].text.startsWith('Goal to date')`))) throw new Error('default period');
  await evalJs(`$setVal(${sel}, '2026-10')`);
  await waitFor(`${drawerText}.includes('−0.91 pts')`, 'Oct contributions');
  await evalJs(`$setVal(${sel}, 'to-date')`);
  await closeWithEsc('G3');
});
await step('G2 individual: status worst first; interval site defaults to Franklin', async () => {
  await openDetails('G2');
  const firstRow = await evalJs(`document.querySelector('${DRAWER} tbody tr').innerText`);
  if (!firstRow.includes('Franklin Elementary') || !firstRow.includes('Can no longer meet')) throw new Error(firstRow);
  const site = await evalJs(`[...document.querySelectorAll('${DRAWER} select')].at(-1).selectedOptions[0].text`);
  if (site !== 'Franklin Elementary') throw new Error(site);
  await closeWithEsc('G2');
});
await step('G17 excluded weeks greyed with the excluded label', async () => {
  await openDetails('G17');
  if ((await evalJs(`(${drawerText}.match(/Excluded — no operating days/g) || []).length`)) !== 2) throw new Error('excluded rows');
  await closeWithEsc('G17');
});

for (const id of ['G2', 'G3', 'G4', 'G8', 'G10', 'G17']) {
  await step(`drawer screenshot ${id}`, async () => {
    await openDetails(id);
    await fullShotOf(`drawer-${id}-1440.png`, 1440, '[data-goal-details-body]');
    await closeWithEsc(id);
  });
}

await step('Card variants page', async () => {
  await proto('Card variants');
  await waitFor(`$cards().length === 17`, '17 cards');
});
await fullShot('card-variants-1440.png', 1440);

finish();
