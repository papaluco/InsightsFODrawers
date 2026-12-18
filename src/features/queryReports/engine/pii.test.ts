import { describe, expect, it } from 'vitest';
import { hasStudentPii } from './pii';

describe('student PII classification', () => {
  it('is false for PII that is not student data', () => {
    expect(hasStudentPii([{ pii: true, sources: ['dbo.NF_User.Email'] }])).toBe(false);
  });
  it('is true when a PII column comes from student data', () => {
    expect(hasStudentPii([{ pii: true, sources: ['dbo.PR_Student.LastName'] }])).toBe(true);
    expect(hasStudentPii([{ pii: true, sources: ['dbo.DE_UserImport.StudentId'] }])).toBe(true);
  });
  it('ignores student columns that are not PII', () => {
    expect(hasStudentPii([{ pii: false, sources: ['dbo.PR_Student.GradeLevel'] }])).toBe(false);
  });
});
