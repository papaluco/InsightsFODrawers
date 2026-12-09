// Shared helpers for the Goals click-through and screenshot scripts. Drives the running prototype in headless
// Chrome over the DevTools protocol (no dependencies; Node 22+, Chrome at the default Windows path), the same
// approach as docs/onboarding/tools. Not part of `npm test`; not linted.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9334;
export const APP_URL = 'http://localhost:5199/insights';
export const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Launches Chrome, opens the Insights dashboard, and returns helpers. Pass the screenshot output folder. */
export async function openInsights(outDir) {
  mkdirSync(outDir, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), 'goals-cdp-'));
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1500,1000', 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 50; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (targets.find(t => t.type === 'page')) break; } catch { /* retry */ }
    await sleep(200);
  }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  const problems = [];
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
    if (d.method === 'Runtime.exceptionThrown') problems.push('EXCEPTION: ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text));
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') problems.push('console.error: ' + d.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
  };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'eval failed');
    return r.result.result.value;
  };
  const waitFor = async (cond, label, ms = 6000) => {
    const start = Date.now();
    while (Date.now() - start < ms) { if (await evalJs(`!!(${cond})`)) return; await sleep(100); }
    throw new Error(`timeout waiting for ${label}`);
  };
  const results = [];
  const step = async (name, fn) => { try { await fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', `${name}: ${e.message}`]); } };
  const metrics = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  // Keyboard: Enter needs text '\r' to activate buttons.
  const key = (k, code, vk) =>
    send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, ...(k === 'Enter' ? { text: '\r' } : {}) }).then(() =>
      send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }),
    );

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url: APP_URL });
  await sleep(500);
  await waitFor(`document.querySelector('button[aria-label=Goals]')`, 'dashboard', 60000);
  await evalJs(`
    window.$dlg = () => document.querySelector('[aria-labelledby=goals-title]');
    window.$t = () => $dlg().innerText;
    window.$btn = (text) => [...$dlg().querySelectorAll('button')].find(b => b.innerText.trim() === text);
    window.$btnStarts = (text) => [...$dlg().querySelectorAll('button')].find(b => b.innerText.trim().startsWith(text));
    window.$cards = () => [...$dlg().querySelectorAll('article')];
    window.$card = (text) => $cards().find(c => c.innerText.includes(text));
    window.$setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('change', { bubbles: true })); };
  `);

  /** Clean capture: dismisses toasts and clears focus first. */
  const clean = () => evalJs(`document.querySelectorAll('button[aria-label="Dismiss notification"]').forEach(b => b.click()); document.activeElement?.blur();`);

  /** Full-height capture of the Goals page: grows the viewport to the scrolling body's height. */
  const fullShot = async (file, width) => {
    await clean();
    await metrics(width, 1000);
    await sleep(400);
    const h = await evalJs(`(() => { const sc = $dlg().querySelector('.overflow-y-auto'); return sc.scrollHeight + sc.getBoundingClientRect().top + 4; })()`);
    await metrics(width, Math.ceil(h));
    await sleep(500);
    const r = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(outDir, file), Buffer.from(r.result.data, 'base64'));
    await metrics(width, 1000);
  };

  /** Full-height capture of an element that scrolls on its own (e.g. the details drawer body, via its selector). */
  const fullShotOf = async (file, width, scrollerSelector) => {
    await clean();
    await metrics(width, 1000);
    await sleep(400);
    // Grow the viewport by exactly the hidden scroll height, so fixed headers and footers around the scroller are kept.
    const h = await evalJs(`(() => { const sc = document.querySelector(${JSON.stringify(scrollerSelector)}); return sc.scrollHeight - sc.clientHeight + window.innerHeight + 4; })()`);
    await metrics(width, Math.max(1000, Math.ceil(h)));
    await sleep(600);
    const r = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(outDir, file), Buffer.from(r.result.data, 'base64'));
    await metrics(width, 1000);
  };

  /** Clicks a Prototype control option: Normal, Loading, Empty, Error, Card variants. */
  const proto = label => evalJs(`[...$dlg().querySelectorAll('[aria-label="Prototype: page state"] button')].find(b => b.innerText === ${JSON.stringify(label)}).click()`);

  const finish = () => {
    for (const [s, n] of results) console.log(s, n);
    console.log(problems.length ? problems.join('\n') : 'No console errors');
    ws.close();
    chrome.kill();
    process.exit(results.some(([s]) => s === 'FAIL') ? 1 : 0);
  };

  return { send, evalJs, waitFor, step, metrics, key, fullShot, fullShotOf, proto, finish, sleep };
}
