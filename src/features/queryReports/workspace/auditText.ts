// View History in plain English (Prompt 3b items 15 and 21). Pure: turns one audit change into a sentence.
// Distribution and schedule entries carry a `detail` object written by qr_save_distribution; older entries don't, so each has a fallback.

import { FORMAT_LABEL, type ExportFormat } from '../engine/files';
import { formatClockUS, formatIsoDateUS } from '../engine/dateFormat';

export interface AuditChange { field: string; before?: unknown; after?: unknown; detail?: Record<string, unknown> }

const FIELD_WORDS: Record<string, string> = {
  name: 'Name', description: 'Description', owner: 'Owner', module: 'Module', mode: 'Mode', sql: 'SQL', parameters: 'Parameters',
};

const quote = (v: unknown) => `"${String(v)}"`;
const empty = (v: unknown) => v === null || v === undefined || v === '';
const list = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
const formatLabel = (f: unknown) => FORMAT_LABEL[f as ExportFormat] ?? String(f ?? '');

function scheduleText(d: Record<string, unknown>): string {
  const time = d.timeLocal ? formatClockUS(String(d.timeLocal)) : '';
  if (d.kind === 'Once') return `once on ${d.startDate ? formatIsoDateUS(String(d.startDate)) : 'a set date'}${time ? ` at ${time}` : ''}`;
  const days = Array.isArray(d.days) ? (d.days as string[]) : [];
  return `${days.length === 7 ? 'every day' : list(days)}${time ? ` at ${time}` : ''}`;
}

/** One change as a sentence. `action` is the audit action of the entry it belongs to. */
export function describeChange(c: AuditChange, action: string): string {
  if (action === 'Add') return `Created as ${quote(c.after)}`;
  if (c.field === 'Distribution') {
    if (c.after === 'Off') return 'Distribution turned off';
    const d = c.detail ?? {};
    const channels = Array.isArray(d.channels) ? (d.channels as string[]) : [];
    const what = `${formatLabel(d.format ?? c.after)}${channels.length ? ` to ${list(channels)}` : ''}`;
    return `${c.before === 'Off' || empty(c.before) ? 'Distribution turned on' : 'Distribution changed'}: ${what}`;
  }
  if (c.field === 'Schedule') {
    if (c.after === 'Off') return 'Schedule turned off';
    return `Schedule set: ${c.detail ? scheduleText(c.detail) : String(c.after)}`;
  }
  if (c.field === 'configuration') return 'Report configuration changed';
  if (c.field === 'Views') return 'Saved views changed';
  const word = FIELD_WORDS[c.field] ?? c.field;
  if (c.field === 'name' || c.field === 'description' || c.field === 'owner' || c.field === 'module' || c.field === 'mode') {
    return empty(c.before) ? `${word} set to ${quote(c.after)}` : empty(c.after) ? `${word} cleared` : `${word} changed from ${quote(c.before)} to ${quote(c.after)}`;
  }
  return `${word} changed`;
}

/** The badge text for an audit action: "Add" reads "Created". */
export const actionLabel = (action: string): string => (action === 'Add' ? 'Created' : action === 'Edit' ? 'Edited' : action === 'Delete' ? 'Deleted' : action === 'Publish' ? 'Published' : action === 'Unpublish' ? 'Unpublished' : action);
