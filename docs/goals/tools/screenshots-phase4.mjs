// Phase 4 (goal cards, NXT-78511): click-through checks, then screenshots to docs/goals/screenshots/phase4/.
// Usage: npx vite --port 5199 --strictPort (leave running), then: node docs/goals/tools/screenshots-phase4.mjs
import { openInsights } from './cdp.mjs';

const OUT = process.argv[2] ?? 'docs/goals/screenshots/phase4';
const { evalJs, waitFor, step, metrics, key, fullShot, proto, finish } = await openInsights(OUT);

await metrics(1440, 1000);
await step('open Goals; 14 cards render', async () => {
  await evalJs(`document.querySelector('button[aria-label=Goals]').click()`);
  await waitFor(`$cards().length === 14`, 'cards');
});
await step('actions menu: hidden ineligible actions, keyboard, Esc returns focus, no card click', async () => {
  await evalJs(`$card('Waste').querySelector('button[aria-haspopup=menu]').focus()`);
  await key('Enter', 'Enter', 13);
  await waitFor(`document.querySelector('[role=menu]') && document.activeElement?.getAttribute('role') === 'menuitem'`, 'menu focus');
  const items = await evalJs(`[...document.querySelectorAll('[role=menuitem]')].map(b => b.innerText).join('|')`);
  if (items !== 'View details|Clone') throw new Error('achieved items: ' + items);
  await key('ArrowDown', 'ArrowDown', 40);
  if ((await evalJs(`document.activeElement.innerText`)) !== 'Clone') throw new Error('arrow');
  await key('Escape', 'Escape', 27);
  await waitFor(`!document.querySelector('[role=menu]') && document.activeElement?.getAttribute('aria-haspopup') === 'menu'`, 'esc focus');
  if (await evalJs(`$dlg().getAttribute('aria-hidden') === 'true'`)) throw new Error('Esc closed the overlay');
});
await step('selection mode: card click toggles, checkbox click toggles once', async () => {
  await evalJs(`$btn('Select').click()`);
  await evalJs(`$cards()[0].querySelector('p').click()`);
  await waitFor(`$t().includes('1 selected')`, 'card toggle');
  await evalJs(`$cards()[1].querySelector('input[type=checkbox]').click()`);
  await waitFor(`$t().includes('2 selected')`, 'checkbox toggle');
  await evalJs(`$btn('Done').click()`);
});
await fullShot('grid-sy2026-27-1440.png', 1440);
await step('Card variants shows all 17 labeled goals', async () => {
  await proto('Card variants');
  await waitFor(`$cards().length === 17`, '17 cards');
});
await fullShot('card-variants-1440.png', 1440);
await proto('Normal');
await waitFor(`$cards().length === 14`, 'normal');
await fullShot('grid-sy2026-27-768.png', 768);

finish();
