// Smart parameters resolve in the district's time zone and school-year calendar (decision 60; plan 7),
// with QA cases near midnight and at the school-year rollover (product review: "Time zone and school year").

import { describe, expect, it } from 'vitest';
import { QR_DEMO_NOW, zonedParts, zonedToUtc } from './demoClock';
import { resolveDateParameter, type DistrictCalendar } from './smartParameters';

// Same calendars as the seed (qr_app.district_calendar).
const cedar: DistrictCalendar = {
  regionId: 101,
  timeZone: 'America/Chicago',
  schoolYears: [
    { label: 'SY 2025–26', start: '2025-08-13', end: '2026-05-28' },
    { label: 'SY 2026–27', start: '2026-08-12', end: '2027-05-27' },
  ],
};
const harbor: DistrictCalendar = {
  regionId: 102,
  timeZone: 'America/New_York',
  schoolYears: [
    { label: 'SY 2025–26', start: '2025-09-03', end: '2026-06-17' },
    { label: 'SY 2026–27', start: '2026-09-08', end: '2027-06-18' },
  ],
};
const mesa: DistrictCalendar = { ...cedar, regionId: 103, timeZone: 'America/Denver' };

describe('demo clock', () => {
  it('is Wednesday, December 9, 2026, 8:15 AM Central', () => {
    expect(zonedParts(QR_DEMO_NOW, 'America/Chicago')).toMatchObject({ year: 2026, month: 12, day: 9, hour: 8, minute: 15, weekday: 3 });
    expect(zonedParts(QR_DEMO_NOW, 'America/New_York').hour).toBe(9);
    expect(zonedParts(QR_DEMO_NOW, 'America/Denver').hour).toBe(7);
  });

  it('converts wall-clock times across DST', () => {
    expect(zonedToUtc(2026, 7, 1, 0, 0, 'America/Chicago').toISOString()).toBe('2026-07-01T05:00:00.000Z'); // CDT
    expect(zonedToUtc(2026, 12, 1, 0, 0, 'America/Chicago').toISOString()).toBe('2026-12-01T06:00:00.000Z'); // CST
  });
});

describe('date smart parameters at the demo clock', () => {
  it('Today is the local day, as UTC instants of local midnights', () => {
    expect(resolveDateParameter('Today', QR_DEMO_NOW, cedar)).toMatchObject({
      firstDay: '2026-12-09', lastDay: '2026-12-09', start: '2026-12-09T06:00:00.000Z', end: '2026-12-10T06:00:00.000Z',
    });
    expect(resolveDateParameter('Today', QR_DEMO_NOW, harbor)).toMatchObject({ start: '2026-12-09T05:00:00.000Z' });
  });

  it('Last week is Monday through Sunday of the previous week', () => {
    expect(resolveDateParameter('LastWeek', QR_DEMO_NOW, cedar)).toMatchObject({
      firstDay: '2026-11-30', lastDay: '2026-12-06', label: 'Last week (Nov 30, 2026 – Dec 6, 2026)',
    });
  });

  it('This week, Last 7 days, Last 30 days, This month, Last month', () => {
    expect(resolveDateParameter('ThisWeek', QR_DEMO_NOW, cedar)).toMatchObject({ firstDay: '2026-12-07', lastDay: '2026-12-09' });
    expect(resolveDateParameter('Last7Days', QR_DEMO_NOW, cedar)).toMatchObject({ firstDay: '2026-12-03', lastDay: '2026-12-09' });
    expect(resolveDateParameter('Last30Days', QR_DEMO_NOW, cedar)).toMatchObject({ firstDay: '2026-11-10', lastDay: '2026-12-09' });
    expect(resolveDateParameter('ThisMonth', QR_DEMO_NOW, cedar)).toMatchObject({ firstDay: '2026-12-01', lastDay: '2026-12-09' });
    expect(resolveDateParameter('LastMonth', QR_DEMO_NOW, cedar)).toMatchObject({ firstDay: '2026-11-01', lastDay: '2026-11-30' });
  });

  it('school years follow each district\'s calendar', () => {
    expect(resolveDateParameter('ThisSchoolYear', QR_DEMO_NOW, cedar)).toMatchObject({
      firstDay: '2026-08-12', lastDay: '2027-05-27', label: expect.stringContaining('SY 2026–27'),
    });
    expect(resolveDateParameter('ThisSchoolYear', QR_DEMO_NOW, harbor)).toMatchObject({ firstDay: '2026-09-08' });
    expect(resolveDateParameter('LastSchoolYear', QR_DEMO_NOW, cedar)).toMatchObject({ firstDay: '2025-08-13', lastDay: '2026-05-28' });
  });
});

describe('near midnight', () => {
  // 05:50 UTC = 11:50 PM Dec 8 in Central, 12:50 AM Dec 9 in Eastern, 10:50 PM Dec 8 in Mountain.
  const lateNight = new Date('2026-12-09T05:50:00Z');

  it('Today differs by district time zone', () => {
    expect(resolveDateParameter('Today', lateNight, cedar)?.firstDay).toBe('2026-12-08');
    expect(resolveDateParameter('Today', lateNight, harbor)?.firstDay).toBe('2026-12-09');
    expect(resolveDateParameter('Today', lateNight, mesa)?.firstDay).toBe('2026-12-08');
  });

  it('Yesterday at 12:05 AM local is the day before, not the UTC day', () => {
    const justAfterMidnightCentral = new Date('2026-12-09T06:05:00Z');
    expect(resolveDateParameter('Yesterday', justAfterMidnightCentral, cedar)?.firstDay).toBe('2026-12-08');
  });

  it('the day DST ends is 25 hours long', () => {
    const r = resolveDateParameter('Yesterday', new Date('2026-11-02T18:00:00Z'), cedar)!;
    expect(r.firstDay).toBe('2026-11-01');
    expect(r.start).toBe('2026-11-01T05:00:00.000Z'); // midnight CDT
    expect(r.end).toBe('2026-11-02T06:00:00.000Z'); // midnight CST
  });

  it('a Monday just after midnight starts a new week', () => {
    const mondayMorning = new Date('2026-12-07T06:01:00Z'); // 12:01 AM Mon Dec 7 Central
    expect(resolveDateParameter('ThisWeek', mondayMorning, cedar)?.firstDay).toBe('2026-12-07');
    const sundayNight = new Date('2026-12-07T05:59:00Z'); // 11:59 PM Sun Dec 6 Central
    expect(resolveDateParameter('ThisWeek', sundayNight, cedar)?.firstDay).toBe('2026-11-30');
  });
});

describe('school-year rollover', () => {
  it('switches at local midnight on the first day of school', () => {
    const before = new Date('2026-08-12T04:59:00Z'); // 11:59 PM Aug 11 CDT
    const after = new Date('2026-08-12T05:00:00Z'); // 12:00 AM Aug 12 CDT
    expect(resolveDateParameter('ThisSchoolYear', before, cedar)?.label).toContain('SY 2025–26');
    expect(resolveDateParameter('ThisSchoolYear', after, cedar)?.label).toContain('SY 2026–27');
    expect(resolveDateParameter('LastSchoolYear', after, cedar)?.label).toContain('SY 2025–26');
  });

  it('summer belongs to the school year that just ended', () => {
    const july = new Date('2026-07-01T15:00:00Z');
    expect(resolveDateParameter('ThisSchoolYear', july, cedar)?.label).toContain('SY 2025–26');
  });

  it('districts roll over on their own dates', () => {
    const sept1 = new Date('2026-09-01T15:00:00Z');
    expect(resolveDateParameter('ThisSchoolYear', sept1, cedar)?.label).toContain('SY 2026–27');
    expect(resolveDateParameter('ThisSchoolYear', sept1, harbor)?.label).toContain('SY 2025–26');
  });

  it('has no Last school year before the earliest one in the calendar', () => {
    expect(resolveDateParameter('LastSchoolYear', new Date('2026-01-15T15:00:00Z'), cedar)).toBeNull();
  });
});
