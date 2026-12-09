// Drives the running app in headless Chrome via the DevTools protocol. Prints PASS/FAIL per step and any console errors.
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = 'http://localhost:5199/settings/onboarding-demo';
const profile = mkdtempSync(join(tmpdir(), 'onb-cdp-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=9333', `--user-data-dir=${profile}`, '--window-size=1500,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let targets;
for (let i = 0; i < 50; i++) {
  try { targets = await (await fetch('http://127.0.0.1:9333/json')).json(); if (targets.find((t) => t.type === 'page')) break; } catch { /* retry */ }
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
window.$rowBtn = (district, label) => [...document.querySelectorAll('tr')].find((tr) => tr.innerText.includes(district))?.querySelector('button[aria-label="' + label + '"]');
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

await step('list loads with presets and seed records', async () => {
  await waitFor(`$t().includes('Needs attention') && $t().includes('Oakmont ISD')`, 'list');
});
await step('Add New opens the drawer; empty save shows field errors', async () => {
  await evalJs(`$btnLike('Add New').click()`);
  await waitFor(`$t().includes('Add Onboarding Configuration')`, 'drawer');
  await evalJs(`$btn('Save').click()`);
  await waitFor(`$t().includes('Select a district.') && $t().includes('Select a Lead Implementer.')`, 'errors');
});
await step('create a record for a district with unavailable license info (non-blocking warning)', async () => {
  await evalJs(`(() => { const c = document.querySelectorAll('input[role=combobox]'); c[0].focus(); $setVal(c[0], 'Prairie'); })()`);
  await waitFor(`[...document.querySelectorAll('[role=option] button')].some(b => b.innerText.includes('Prairie Wind SD'))`, 'district option');
  await evalJs(`[...document.querySelectorAll('[role=option] button')].find(b => b.innerText.includes('Prairie Wind SD')).click()`);
  await evalJs(`(() => { const c = document.querySelectorAll('input[role=combobox]'); c[1].focus(); $setVal(c[1], 'Taylor'); })()`);
  await waitFor(`[...document.querySelectorAll('[role=option] button')].some(b => b.innerText.includes('Taylor Brooks'))`, 'implementer option');
  await evalJs(`[...document.querySelectorAll('[role=option] button')].find(b => b.innerText.includes('Taylor Brooks')).click()`);
  // All modules are checked by default on Add (SME review, 2026-12-09).
  await waitFor(`$t().includes('License information is unavailable')`, 'license warning');
  await evalJs(`$btn('Save').click()`);
  await waitFor(`$t().includes('Onboarding configuration created')`, 'success toast');
  await waitFor(`$t().includes('Prairie Wind SD')`, 'new row');
});
await step('Add lists only districts that can be onboarded', async () => {
  await evalJs(`$btnLike('Add New').click()`);
  await waitFor(`$t().includes('Add Onboarding Configuration') && $t().includes('Not listed?')`, 'drawer with hint');
  const offered = async (name) => {
    await evalJs(`(() => { const c = document.querySelectorAll('input[role=combobox]')[0]; c.focus(); $setVal(c, ${JSON.stringify(name)}); })()`);
    await sleep(150);
    return evalJs(`[...document.querySelectorAll('[role=option] button')].some(b => b.innerText.includes(${JSON.stringify(name)}))`);
  };
  if (await offered('Prairie Wind SD')) throw new Error('district with an onboarding is offered');
  if (await offered('Kingsport')) throw new Error('district marked Implementation complete is offered');
  if (await offered('Training District')) throw new Error('demo district is offered');
  if (!(await offered('Bluebonnet'))) throw new Error('available district is missing');
  const allChecked = await evalJs(`['Eligibility', 'FamilyHub', 'Accountability'].every(m => [...document.querySelectorAll('label')].find(l => l.innerText.startsWith(m)).querySelector('input').checked)`);
  if (!allChecked) throw new Error('modules are not all checked by default');
  await evalJs(`$btn('Cancel').click()`);
  await sleep(200);
});
await step('View Details shows settings summary', async () => {
  await evalJs(`$rowBtn('Oakmont ISD', 'View Details').click()`);
  await waitFor(`$t().includes('Onboarding Configuration Details') && $t().includes('Settings configured')`, 'details');
  await evalJs(`$btn('Close').click()`);
});
await step('Checklist status opens the checklist', async () => {
  await evalJs(`[...document.querySelectorAll('tr')].find(t => t.innerText.includes('Oakmont ISD')).querySelector('button[title="Open checklist"]').click()`);
  await waitFor(`location.pathname.endsWith('/checklist')`, 'checklist page');
  await evalJs(`history.back()`);
  await waitFor(`$t().includes('Oakmont ISD') && $t().includes('Needs attention')`, 'back on the list');
});
await step('Fulfillment: failed operation is retried alone', async () => {
  await evalJs(`document.querySelector('[aria-label="Actions for Oakmont ISD"]').click()`);
  await evalJs(`[...document.querySelectorAll('[role=menuitem]')].find(b => b.innerText.startsWith('Open Fulfillment')).click()`);
  await waitFor(`$t().includes('Retry failed (1)')`, 'fulfillment with 1 failure');
  await evalJs(`$btnLike('Retry failed').click()`);
  await waitFor(`document.querySelector('[role=dialog]')`, 'confirm');
  await evalJs(`$btn('Retry').click()`);
  await waitFor(`$t().includes('Retry failed (0)')`, 'retry done', 10000);
});
await step('Manual tab lists tasks', async () => {
  await evalJs(`$btnLike('Manual').click()`);
  await waitFor(`$t().includes('Mark Complete')`, 'manual tasks');
});
await step('Audit history shows entries', async () => {
  await evalJs(`document.querySelector('button[aria-label="Audit History"]').click()`);
  await waitFor(`$t().includes('Apply Configuration') || $t().includes('Retry failed')`, 'audit entries');
  await evalJs(`document.querySelector('button[aria-label=Close]').click()`);
});
await step('switch to District Director: sees own checklist home, not the list', async () => {
  await evalJs(`$btn('Back').click()`);
  await waitFor(`$t().includes('Needs attention')`, 'list');
  await evalJs(`$setVal(document.querySelector('select[aria-label="Viewing as"]'), 'director')`);
  await waitFor(`$t().includes('Onboarding Checklist') && !$t().includes('Add New')`, 'district home');
});
await step('district opens checklist; empty submit is rejected with errors', async () => {
  await evalJs(`$btnLike('Open Checklist').click()`);
  await waitFor(`$t().includes('Onboarding Checklist') && $t().includes('answers approved')`, 'checklist');
  await evalJs(`$btn('Submit').click()`);
  await waitFor(`$t().includes('This question is required.')`, 'required message on the row');
});
await step('district answers a question and saves progress', async () => {
  await evalJs(`(() => { const r = document.querySelectorAll('input[type=radio]'); r[0].click(); })()`);
  await evalJs(`$btn('Save progress').click()`);
  await waitFor(`$t().includes('Progress saved')`, 'saved toast');
});
await step('district cannot see internal instructions', async () => {
  if (await evalJs(`$t().includes('Internal instructions') || $t().includes('Mapping confidence')`)) throw new Error('internal content visible');
});
await step('switch to Customer Support: Reports and Question Settings open', async () => {
  await evalJs(`$setVal(document.querySelector('select[aria-label="Viewing as"]'), 'cs')`);
  await evalJs(`$btn('Back').click()`);
  await waitFor(`$t().includes('Add New')`, 'list');
  await evalJs(`$btnLike('Reports').click()`);
  await waitFor(`$t().includes('Onboarding Metrics & Reporting') && $t().includes('Detailed report')`, 'reports');
  await evalJs(`$btn('Back').click()`);
  await waitFor(`$t().includes('Add New')`, 'list');
  await evalJs(`document.querySelector('button[aria-label="Settings"]').click()`);
  await waitFor(`$t().includes('Customer-facing help')`, 'question settings');
});
await step('Question Settings: edit help text and save', async () => {
  await evalJs(`$setVal(document.querySelectorAll('textarea')[0], 'We use this to set your go-live date.')`);
  await evalJs(`$btn('Save').click()`);
  await waitFor(`$t().includes('Question text saved')`, 'saved');
});
await step('Cancel Onboarding requires a reason', async () => {
  await evalJs(`$btn('Back').click()`);
  await waitFor(`$t().includes('Add New')`, 'list');
  await evalJs(`document.querySelector('[aria-label="Actions for Prairie Wind SD"]').click()`);
  await evalJs(`[...document.querySelectorAll('[role=menuitem]')].find(b => b.innerText.startsWith('Cancel Onboarding')).click()`);
  await waitFor(`document.querySelector('[role=dialog] textarea')`, 'dialog');
  const disabled = await evalJs(`[...document.querySelectorAll('[role=dialog] button')].find(b => b.innerText === 'Cancel Onboarding').disabled`);
  if (!disabled) throw new Error('confirm should be disabled without a reason');
  await evalJs(`$setVal(document.querySelector('[role=dialog] textarea'), 'Test cancellation')`);
  await evalJs(`[...document.querySelectorAll('[role=dialog] button')].find(b => b.innerText === 'Cancel Onboarding').click()`);
  await waitFor(`$t().includes('Onboarding cancelled')`, 'cancelled toast');
});

for (const [s, n] of results) console.log(s, n);
console.log('\nConsole/page errors:', problems.length ? '\n' + [...new Set(problems)].join('\n') : 'none');
ws.close();
chrome.kill();
process.exit(0);
