import { describe, expect, it } from 'vitest';
import { dueAt, isDue, localDay, nextOccurrence, validateSchedule, zonedToUtc, type ScheduleDef } from './schedule';
import { QR_DEMO_NOW } from './demoClock';

const CT = 'America/Chicago';

describe('zonedToUtc', () => {
  it('converts district local time to UTC, across daylight saving', () => {
    expect(zonedToUtc('2026-12-07', '06:00', CT).toISOString()).toBe('2026-12-07T12:00:00.000Z'); // CST, UTC-6
    expect(zonedToUtc('2026-07-06', '06:00', CT).toISOString()).toBe('2026-07-06T11:00:00.000Z'); // CDT, UTC-5
    expect(zonedToUtc('2026-12-07', '07:00', 'America/New_York').toISOString()).toBe('2026-12-07T12:00:00.000Z');
  });
  it('reads the local calendar day and weekday', () => {
    expect(localDay(new Date('2026-12-09T03:30:00Z'), CT)).toEqual({ date: '2026-12-08', weekday: 'Tue' });
  });
});

describe('nextOccurrence (Scheduling: once or recurring, days, time)', () => {
  const weekly: ScheduleDef = { kind: 'Recurring', startDate: '2026-10-12', endDate: null, days: ['Mon'], timeLocal: '06:00' };
  it('finds the next matching day after a moment, in the district time zone', () => {
    // Wed Dec 9 8:15 AM CT → next Monday is Dec 14, 6:00 AM CT
    expect(nextOccurrence(weekly, QR_DEMO_NOW, CT)?.toISOString()).toBe('2026-12-14T12:00:00.000Z');
  });
  it('does not start before the start date', () => {
    expect(nextOccurrence({ ...weekly, startDate: '2027-01-04' }, QR_DEMO_NOW, CT)?.toISOString()).toBe('2027-01-04T12:00:00.000Z');
  });
  it('stops after the end date', () => {
    expect(nextOccurrence({ ...weekly, endDate: '2026-12-10' }, QR_DEMO_NOW, CT)).toBeNull();
  });
  it('handles several days and weekdays only', () => {
    const wk: ScheduleDef = { kind: 'Recurring', startDate: '2026-11-30', endDate: null, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], timeLocal: '07:00' };
    // Wed Dec 9 at 8:15 CT is after 7:00, so the next run is Thursday
    expect(nextOccurrence(wk, QR_DEMO_NOW, CT)?.toISOString()).toBe('2026-12-10T13:00:00.000Z');
  });
  it('Once runs a single time, and never in the past', () => {
    const once: ScheduleDef = { kind: 'Once', startDate: '2026-12-11', endDate: null, days: [], timeLocal: '09:30' };
    expect(nextOccurrence(once, QR_DEMO_NOW, CT)?.toISOString()).toBe('2026-12-11T15:30:00.000Z');
    expect(nextOccurrence({ ...once, startDate: '2026-12-01' }, QR_DEMO_NOW, CT)).toBeNull();
  });
});

describe('due schedules (the "Run due schedules now" stand-in for the background job)', () => {
  const s = { kind: 'Recurring' as const, startDate: '2026-10-12', endDate: null, days: ['Mon'], timeLocal: '06:00' };
  it('a saved schedule with no next run is due at its first run after it was saved', () => {
    expect(dueAt({ ...s, updatedOn: '2026-10-05T15:20:00Z' }, CT)?.toISOString()).toBe('2026-10-12T11:00:00.000Z');
    expect(isDue({ ...s, updatedOn: '2026-10-05T15:20:00Z' }, QR_DEMO_NOW, CT)).toBe(true);
  });
  it('after it runs, the next run is in the future', () => {
    expect(isDue({ ...s, nextRun: '2026-12-14T12:00:00Z' }, QR_DEMO_NOW, CT)).toBe(false);
  });
});

describe('validateSchedule', () => {
  it('requires a start date, a time and (for recurring) at least one day', () => {
    expect(Object.keys(validateSchedule({ kind: 'Recurring', startDate: '', endDate: null, days: [], timeLocal: '' })).sort()).toEqual(['days', 'startDate', 'timeLocal']);
    expect(validateSchedule({ kind: 'Once', startDate: '2026-12-11', endDate: null, days: [], timeLocal: '09:00' })).toEqual({});
  });
  it('an end date may be blank, but not before the start', () => {
    expect(validateSchedule({ kind: 'Recurring', startDate: '2026-12-11', endDate: null, days: ['Fri'], timeLocal: '09:00' })).toEqual({});
    expect(validateSchedule({ kind: 'Recurring', startDate: '2026-12-11', endDate: '2026-12-01', days: ['Fri'], timeLocal: '09:00' }).endDate).toMatch(/before/);
  });
});
