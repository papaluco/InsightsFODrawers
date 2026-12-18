import { describe, expect, it } from 'vitest';
import { actionLabel, describeChange } from './auditText';

describe('View History in plain English', () => {
  it('says Created as "name"', () => {
    expect(actionLabel('Add')).toBe('Created');
    expect(describeChange({ field: 'name', after: 'Failed imports, last 30 days' }, 'Add')).toBe('Created as "Failed imports, last 30 days"');
  });
  it('describes distribution with format and channels', () => {
    expect(describeChange({ field: 'Distribution', before: 'Off', after: 'CSV', detail: { format: 'CSV', channels: ['Email', 'Inbox', 'SFTP'] } }, 'Edit'))
      .toBe('Distribution turned on: CSV to Email, Inbox and SFTP');
    expect(describeChange({ field: 'Distribution', before: 'CSV', after: 'PDF', detail: { format: 'PDF', channels: ['Email'] } }, 'Edit')).toBe('Distribution changed: PDF to Email');
    expect(describeChange({ field: 'Distribution', before: 'CSV', after: 'Off' }, 'Edit')).toBe('Distribution turned off');
  });
  it('describes schedules', () => {
    expect(describeChange({ field: 'Schedule', after: 'Recurring', detail: { kind: 'Recurring', days: ['Mon', 'Wed'], timeLocal: '07:00:00' } }, 'Edit')).toBe('Schedule set: Mon and Wed at 7:00 AM');
    expect(describeChange({ field: 'Schedule', after: 'Once', detail: { kind: 'Once', startDate: '2026-12-10', timeLocal: '13:30' } }, 'Edit')).toBe('Schedule set: once on 12/10/2026 at 1:30 PM');
    expect(describeChange({ field: 'Schedule', after: 'Off' }, 'Edit')).toBe('Schedule turned off');
  });
  it('falls back for old entries and other fields', () => {
    expect(describeChange({ field: 'Schedule', after: 'Recurring' }, 'Edit')).toBe('Schedule set: Recurring');
    expect(describeChange({ field: 'name', before: 'A', after: 'B' }, 'Edit')).toBe('Name changed from "A" to "B"');
    expect(describeChange({ field: 'configuration' }, 'Edit')).toBe('Report configuration changed');
  });
});
