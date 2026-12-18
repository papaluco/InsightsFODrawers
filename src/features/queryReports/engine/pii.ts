// Which kind of PII an export holds (Prompt 3b item 17). The PDF footer says "Contains PII", and "Contains student PII" only when a
// PII column comes from student data. The prototype's dictionary doesn't classify PII by person type, so a column counts as student
// data when its table or column name says "student". Production reads the Data Dictionary's PII category instead.

import type { OutputColumn } from './types';

const STUDENT = /student/i;

/** True when at least one PII output column comes from a student table or column. */
export const hasStudentPii = (outputs: ReadonlyArray<Pick<OutputColumn, 'pii' | 'sources'>>): boolean =>
  outputs.some((o) => o.pii && o.sources.some((s) => STUDENT.test(s)));
