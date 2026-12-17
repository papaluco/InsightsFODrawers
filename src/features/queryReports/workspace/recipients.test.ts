import { describe, expect, it } from 'vitest';
import { decidePii, expandRecipients, parseEmails, userCanViewPii, userEmail, type Directory } from './recipients';

const dir: Directory = {
  roles: [{ roleId: 10101, name: 'Reports Viewer' }, { roleId: 10103, name: 'District IT' }, { roleId: 10102, name: 'Director' }],
  users: [
    { userId: 101001, name: 'Riley Ashdown', active: true, roleIds: [10101] },
    { userId: 101003, name: 'Morgan Calloway', active: true, roleIds: [10103] },
    { userId: 101010, name: 'Logan Dunleavy', active: false, roleIds: [10102] },
  ],
};

describe('recipients and PII access (decision 61)', () => {
  it('District IT and Director hold the PII viewer role; Reports Viewer does not', () => {
    expect(userCanViewPii(dir.users[0], dir)).toBe(false);
    expect(userCanViewPii(dir.users[1], dir)).toBe(true);
    expect(userCanViewPii(dir.users[2], dir)).toBe(true);
  });
  it('expands users and roles, each person once, then external addresses (who never have PII access)', () => {
    const r = expandRecipients({ userIds: [101001], roleIds: [10101, 10103], externalEmails: ['a@x.org'] }, dir);
    expect(r.map((x) => x.name)).toEqual(['Riley Ashdown', 'Morgan Calloway', 'a@x.org']);
    expect(r.map((x) => x.pii)).toEqual([false, true, false]);
    expect(r[2].kind).toBe('external');
  });
  it('keeps inactive users so the send can say they were skipped', () => {
    const r = expandRecipients({ userIds: [101010], roleIds: [], externalEmails: [] }, dir);
    expect(r[0].active).toBe(false);
  });
  it('makes example.org addresses for fake users', () => {
    expect(userEmail('Morgan Calloway')).toBe('morgan.calloway@example.org');
  });
  it('parses external addresses, dropping duplicates and reporting the bad ones', () => {
    expect(parseEmails('a@x.org, A@x.org; nope  b@y.com')).toEqual({ valid: ['a@x.org', 'b@y.com'], invalid: ['nope'] });
  });
});

describe('what a recipient gets', () => {
  const base = { piiColumns: ['First name', 'Email'], plainCompiles: false, strippedCompiles: true };
  it('a recipient with PII access gets everything', () => {
    expect(decidePii({ ...base, recipientPii: true })).toEqual({ kind: 'full' });
  });
  it('a recipient without it gets the file without the PII columns, when the rest does not depend on PII', () => {
    expect(decidePii({ ...base, recipientPii: false })).toEqual({ kind: 'strip', columns: ['First name', 'Email'] });
  });
  it('is blocked when the report needs PII to run (SQL, or PII in a filter)', () => {
    expect(decidePii({ ...base, recipientPii: false, strippedCompiles: false })).toMatchObject({ kind: 'block' });
  });
  it('a report with no PII goes to everyone, unless its filters use PII', () => {
    expect(decidePii({ recipientPii: false, piiColumns: [], plainCompiles: true, strippedCompiles: false })).toEqual({ kind: 'full' });
    expect(decidePii({ recipientPii: false, piiColumns: [], plainCompiles: false, strippedCompiles: false })).toMatchObject({ kind: 'block' });
  });
});
