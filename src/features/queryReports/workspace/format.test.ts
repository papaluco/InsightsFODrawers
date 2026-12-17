import { describe, expect, it } from 'vitest';
import { cellKind, formatCell } from './format';

describe('result cell formatting', () => {
  it('maps Postgres types to display kinds', () => {
    expect(cellKind('timestamp without time zone')).toBe('timestamp');
    expect(cellKind('date')).toBe('date');
    expect(cellKind('boolean')).toBe('boolean');
    expect(cellKind('bigint')).toBe('number');
    expect(cellKind('numeric(18,4)')).toBe('number');
    expect(cellKind('character varying(50)')).toBe('text');
  });
  it('shows UTC timestamps in the district time zone, and plain dates as they are', () => {
    expect(formatCell('2026-12-09T13:50:00', 'timestamp', undefined, 'America/Chicago')).toBe('Dec 9, 2026, 7:50 AM');
    expect(formatCell('2026-12-09T13:50:00', 'timestamp', undefined, 'America/New_York')).toBe('Dec 9, 2026, 8:50 AM');
    expect(formatCell('2026-12-09', 'date', undefined, 'America/Los_Angeles')).toBe('Dec 9, 2026');
    expect(formatCell('2026-12-09T13:50:00', 'timestamp', { kind: 'date', dateStyle: 'short' }, 'America/Chicago')).toBe('12/9/2026');
    expect(formatCell('2026-12-09', 'date', { kind: 'date', dateStyle: 'long' }, 'UTC')).toBe('December 9, 2026');
  });
  it('formats numbers, currency and percent', () => {
    expect(formatCell(1234567, 'number', undefined, 'UTC')).toBe('1,234,567');
    expect(formatCell(1234.5, 'number', { kind: 'currency', decimals: 2 }, 'UTC')).toBe('$1,234.50');
    expect(formatCell(0.125, 'number', { kind: 'percent', decimals: 1 }, 'UTC')).toBe('12.5%');
    expect(formatCell(3, 'number', { kind: 'number', decimals: 2 }, 'UTC')).toBe('3.00');
  });
  it('shows booleans as Yes/No and blanks as empty', () => {
    expect(formatCell(true, 'boolean', undefined, 'UTC')).toBe('Yes');
    expect(formatCell(false, 'boolean', undefined, 'UTC')).toBe('No');
    expect(formatCell(null, 'text', undefined, 'UTC')).toBe('');
  });
});
