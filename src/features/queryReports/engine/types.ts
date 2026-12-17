// Shared engine types. The engine is pure TypeScript: it never talks to Supabase or React.

/** Who is running the query, as far as the engine needs to know (built by access/access.ts). */
export interface QueryContext {
  /** District users see only their district and never see Hidden columns; CyberSoft roles see Hidden columns. */
  audience: 'district' | 'cybersoft';
  /** PII viewer role (brief decision 32: checked at run time, column level). */
  piiViewer: boolean;
  /** Districts in scope (RegionId). District users: exactly their own. Global users: one, several or all. */
  regionIds: number[];
  /** Demo clock (engine/demoClock.ts). */
  now: Date;
  /** Values for @Param placeholders (SQL mode) and Visual-mode parameters, already resolved. */
  parameters?: Record<string, ParameterValue>;
}

export type ParameterValue =
  | string
  | number
  | boolean
  | null
  | Array<string | number>
  | { start: string; end: string }; // date range, ISO instants in UTC, end exclusive

export type DiagnosticCode =
  | 'PARSE' // the SQL couldn't be read
  | 'BLOCKED' // a Query safety rule rejected it
  | 'LIMITATION' // valid T-SQL the prototype doesn't translate
  | 'UNKNOWN' // a table or column isn't in the Data Dictionary
  | 'PARAMETER' // a parameter has no value
  | 'INFO'; // a note (no effect on running)

export interface Diagnostic {
  severity: 'error' | 'warning' | 'info';
  code: DiagnosticCode;
  message: string;
  table?: string;
  column?: string;
  /** Character offset in the SQL text, when known (the editor underlines there). */
  offset?: number;
}

export interface OutputColumn {
  name: string;
  /** Base columns behind this output, traced through aliases, derived tables and CTEs (dbo.Table.Column). */
  sources: string[];
  pii: boolean;
}

export interface CompileResult {
  ok: boolean;
  diagnostics: Diagnostic[];
  /** The T-SQL the user sees (SQL mode: their text; Visual mode: the generated SQL). */
  tsql: string;
  /** The Postgres that runs (prototype only; production runs T-SQL on SQL Server). */
  postgres: string | null;
  outputs: OutputColumn[];
  dependencies: { tables: string[]; columns: string[] };
  /** Any output column is PII (logged for every export, decision 61). */
  containsPii: boolean;
}

export const PROTOTYPE_LIMITATION = 'Not supported in the prototype';
