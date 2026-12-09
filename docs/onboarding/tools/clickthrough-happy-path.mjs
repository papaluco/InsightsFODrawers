// Drives the running app in headless Chrome via the DevTools protocol. Prints PASS/FAIL per step and any console errors.
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = 'http://localhost:5199/settings/onboarding-demo';
const profile = mkdtempSync(join(tmpdir(), 'onb-cdp-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=9335', `--user-data-dir=${profile}`, '--window-size=1500,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let targets;
for (let i = 0; i < 50; i++) {
  try { targets = await (await fetch('http://127.0.0.1:9335/json')).json(); if (targets.find((t) => t.type === 'page')) break; } catch { /* retry */ }
  await sleep(200);
}
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
const problems = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') problems.push('EXCEPTION: ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text));
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') problems.push('console.error: ' + d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'eval failed');
  return r.result.result.value;
};
await send('Runtime.enable');
await send('Page.enable');

const helpers = `
window.$t = () => document.body.innerText;
window.$btn = (text) => [...document.querySelectorAll('button,a')].find((b) => b.innerText.trim() === text);
window.$btnLike = (text) => [...document.querySelectorAll('button')].find((b) => b.innerText.includes(text));
window.$setVal = (el, v) => { const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); };
`;
const install = () => evalJs(helpers);
const waitFor = async (cond, label, ms = 8000) => {
  const start = Date.now();
  while (Date.now() - start < ms) { if (await evalJs(`!!(${cond})`)) return; await sleep(120); }
  throw new Error(`timeout waiting for ${label}`);
};
const results = [];
const step = async (name, fn) => {
  try { await fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', `${name}: ${e.message}`]); }
};

await send('Page.navigate', { url: URL });
await sleep(1500);
await install();
const menu = async (district, item) => {
  await evalJs(`document.querySelector('[aria-label="Actions for ${district}"]').click()`);
  await sleep(100);
  await evalJs(`[...document.querySelectorAll('[role=menuitem]')].find(b => b.innerText.startsWith('${item}')).click()`);
};
const toast = (t) => waitFor(`$t().includes(${JSON.stringify(t)})`, `toast "${t}"`, 10000);
const dialogBtn = (label) => evalJs(`[...document.querySelectorAll('[role=dialog] button')].find(b => b.innerText === '${label}').click()`);

await step('Riverbend: open review and approve', async () => {
  await waitFor(`$t().includes('Riverbend USD')`, 'list');
  await menu('Riverbend USD', 'Open Checklist');
  await waitFor(`$t().includes('Onboarding Checklist') && $t().includes('Select all waiting for review')`, 'review');
  await evalJs(`[...document.querySelectorAll('button')].find(b => b.innerText.startsWith('Select all waiting for review')).click()`);
  await waitFor(`[...document.querySelectorAll('button')].some(b => b.innerText.startsWith('Approve ('))`, 'bulk toolbar');
  await evalJs(`[...document.querySelectorAll('button')].find(b => b.innerText.startsWith('Approve (')).click()`);
  await toast('answer(s) approved');
});
await step('Fulfillment: apply all, mark manual tasks, complete configuration', async () => {
  await evalJs(`document.querySelector('button[aria-label="Open Fulfillment"]').click()`);
  await waitFor(`$t().includes('Apply Configuration')`, 'fulfillment');
  await evalJs(`$btn('Apply Configuration').click()`);
  await waitFor(`document.querySelector('[role=dialog]')`, 'dialog');
  await dialogBtn('Apply');
  await toast('All operations completed');
  await evalJs(`$btnLike('Manual').click()`);
  await waitFor(`$t().includes('Mark Complete')`, 'manual');
  for (let i = 0; i < 12; i++) {
    const has = await evalJs(`!![...document.querySelectorAll('button')].find(b => b.innerText === 'Mark Complete' && !b.disabled)`);
    if (!has) break;
    await evalJs(`[...document.querySelectorAll('button')].find(b => b.innerText === 'Mark Complete' && !b.disabled).click()`);
    await sleep(150);
  }
  await evalJs(`$btn('Complete Configuration').click()`);
  await toast('Configuration marked complete');
});
await step('Complete is blocked until Data Exchange is done, and says why', async () => {
  await evalJs(`$btn('Back').click()`);
  await waitFor(`$t().includes('Add New')`, 'list');
  await evalJs(`document.querySelector('[aria-label="Actions for Riverbend USD"]').click()`);
  const info = await evalJs(`(() => { const b = [...document.querySelectorAll('[role=menuitem]')].find(x => x.innerText.startsWith('Complete Onboarding')); return { disabled: b.disabled, text: b.innerText }; })()`);
  if (!info.disabled) throw new Error('Complete should be disabled');
  if (!info.text.includes('Data Exchange')) throw new Error('reason missing: ' + info.text);
  await evalJs(`document.querySelector('.fixed.inset-0.z-40').click()`);
});
await step('Data Exchange: configure and verify every import, complete phase', async () => {
  await menu('Riverbend USD', 'Open Data Exchange');
  await waitFor(`$t().includes('Data Exchange Onboarding')`, 'dx page');
  // 2026-12-09: there is no "Associate" step any more (removed 2026-12-02). Each import's "Mark verified" opens its
  // verification page, where the demo controls stand in for saving the configuration and a successful run.
  const n = await evalJs(`[...document.querySelectorAll('button')].filter(b => b.innerText === 'Mark verified').length`);
  if (n < 3) throw new Error('expected several requirements, got ' + n);
  for (let i = 0; i < n; i++) {
    await evalJs(`[...document.querySelectorAll('button')].find(b => b.innerText === 'Mark verified').click()`);
    await waitFor(`$t().includes('Import Verification')`, 'verification');
    await evalJs(`$btnLike('Simulate: save configuration').click()`);
    await evalJs(`$btnLike('Simulate: successful run').click()`);
    await sleep(150);
    await evalJs(`$btn('Mark Verified').click()`);
    await toast('Marked Verified');
    await evalJs(`$btnLike('Back to Data Exchange').click()`);
    await waitFor(`$t().includes('Data Exchange Onboarding')`, 'back');
  }
  await evalJs(`$btn('Complete Data Exchange').click()`);
  await toast('Data Exchange phase complete');
});
await step('Complete Onboarding then Close', async () => {
  await evalJs(`$btn('Back').click()`);
  await waitFor(`$t().includes('Add New')`, 'list');
  await menu('Riverbend USD', 'Complete Onboarding');
  await waitFor(`document.querySelector('[role=dialog]')`, 'dialog');
  await dialogBtn('Complete Onboarding');
  await toast('Onboarding marked Completed');
  await menu('Riverbend USD', 'Close');
  await waitFor(`document.querySelector('[role=dialog]')`, 'dialog');
  await dialogBtn('Close');
  await toast('Onboarding closed');
});
await step('Closed record is read-only: Edit, Cancel, Complete, Close disabled; view actions available', async () => {
  await evalJs(`[...document.querySelectorAll('button')].find(b => b.innerText.startsWith('Closed / Cancelled')).click()`);
  await waitFor(`$t().includes('Riverbend USD')`, 'archived list');
  await evalJs(`document.querySelector('[aria-label="Actions for Riverbend USD"]').click()`);
  const states = await evalJs(`Object.fromEntries([...document.querySelectorAll('[role=menuitem]')].map(b => [b.innerText.split('\\n')[0], b.disabled]))`);
  if (!states['Cancel Onboarding'] || !states['Complete Onboarding'] || !states['Close']) throw new Error(JSON.stringify(states));
  if (states['View Audit History']) throw new Error('view actions should stay available: ' + JSON.stringify(states));
  // Edit and View Details are icons before the menu (house convention).
  const icons = await evalJs(`(() => { const tr = [...document.querySelectorAll('tr')].find(t => t.innerText.includes('Riverbend USD')); return { edit: tr.querySelector('button[aria-label="Edit"]').disabled, details: tr.querySelector('button[aria-label="View Details"]').disabled }; })()`);
  if (!icons.edit || icons.details) throw new Error('icons: ' + JSON.stringify(icons));
});

for (const [s, n] of results) console.log(s, n);
console.log('\nConsole/page errors:', problems.length ? '\n' + [...new Set(problems)].join('\n') : 'none');
ws.close();
chrome.kill();
process.exit(0);
