// Formula editor language (brief: Visual mode capabilities: "a formula editor with Excel-style formulas such as
// IF([Status]="A", "Apple", "Other") for power users"). Excel-style text → T-SQL, which then goes through the same compiler
// (function allowlist = the function catalog, Data Dictionary checks, scoping) as every other query.
//
// What is translated: [Field label] references, "double-quoted" strings, IF → IIF, & → +, == → =, a few Excel function
// names (TEXT, MID, FIND, SUBSTITUTE, CONCATENATE, TODAY, NOW, ISBLANK). Everything else passes through, so T-SQL
// function names from the catalog (LEN, DATEADD, …) work as they are. Nothing here decides what is allowed.

import { FUNCTION_CATALOG } from './functions';

type Token = { t: 'ref' | 'str' | 'num' | 'word' | 'op' | 'space'; v: string; pos: number };

export type FormulaResult = { ok: true; tsql: string } | { ok: false; error: string; pos: number };

/** Excel names the editor accepts besides the catalog's T-SQL names. */
const ALIASES: Record<string, string> = {
  IF: 'IIF',
  CONCATENATE: 'CONCAT',
  TEXT: 'FORMAT',
  MID: 'SUBSTRING',
  FIND: 'CHARINDEX',
  SUBSTITUTE: 'REPLACE',
  NOW: 'GETDATE',
  LEN: 'LEN',
};

/** Every function name the editor offers: the catalog plus the Excel aliases. */
export function formulaFunctionNames(): string[] {
  return [...new Set([...FUNCTION_CATALOG.map((f) => f.name), 'IF', 'CONCATENATE', 'TEXT', 'MID', 'FIND', 'SUBSTITUTE', 'TODAY', 'NOW', 'ISBLANK'])].sort();
}

function tokenize(input: string): Token[] | { error: string; pos: number } {
  const out: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const c = input[i];
    const start = i;
    if (/\s/.test(c)) {
      while (i < input.length && /\s/.test(input[i])) i += 1;
      out.push({ t: 'space', v: ' ', pos: start });
    } else if (c === '[') {
      const end = input.indexOf(']', i + 1);
      if (end < 0) return { error: 'A [Field] reference is missing its closing ].', pos: start };
      out.push({ t: 'ref', v: input.slice(i + 1, end), pos: start });
      i = end + 1;
    } else if (c === '"' || c === "'") {
      let s = '';
      i += 1;
      let closed = false;
      while (i < input.length) {
        if (input[i] === c && input[i + 1] === c) { s += c; i += 2; }
        else if (input[i] === c) { i += 1; closed = true; break; }
        else { s += input[i]; i += 1; }
      }
      if (!closed) return { error: 'A text value is missing its closing quote.', pos: start };
      out.push({ t: 'str', v: s, pos: start });
    } else if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(input[i + 1] ?? ''))) {
      while (i < input.length && /[0-9.]/.test(input[i])) i += 1;
      out.push({ t: 'num', v: input.slice(start, i), pos: start });
    } else if (/[A-Za-z_]/.test(c)) {
      while (i < input.length && /[A-Za-z0-9_]/.test(input[i])) i += 1;
      out.push({ t: 'word', v: input.slice(start, i), pos: start });
    } else if ('<>=!'.includes(c) && '=>'.includes(input[i + 1] ?? '')) {
      i += 2;
      out.push({ t: 'op', v: input.slice(start, i), pos: start });
    } else if ('+-*/%(),&<>='.includes(c)) {
      i += 1;
      out.push({ t: 'op', v: c, pos: start });
    } else {
      return { error: `Unexpected "${c}".`, pos: start };
    }
  }
  return out;
}

/** Index of the ")" matching the "(" at `open`, in a token list. */
function matchParen(tokens: Token[], open: number): number {
  let depth = 0;
  for (let i = open; i < tokens.length; i += 1) {
    if (tokens[i].t === 'op' && tokens[i].v === '(') depth += 1;
    if (tokens[i].t === 'op' && tokens[i].v === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Excel-style formula → T-SQL. `resolveRef` turns a [Field label] into the SQL for that field (or null when there is no
 * such field). `[Value]` is the previous step's value when the formula is a transform in a chain.
 */
export function translateFormula(input: string, resolveRef: (label: string) => string | null): FormulaResult {
  const text = input.trim();
  if (!text) return { ok: false, error: 'Enter a formula.', pos: 0 };
  const tokens = tokenize(text);
  if (!Array.isArray(tokens)) return { ok: false, ...tokens };

  const out: string[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    switch (tok.t) {
      case 'space': out.push(' '); break;
      case 'num': out.push(tok.v); break;
      case 'str': out.push(`'${tok.v.replace(/'/g, "''")}'`); break;
      case 'ref': {
        const sql = resolveRef(tok.v);
        if (sql === null) return { ok: false, error: `There is no field named [${tok.v}].`, pos: tok.pos };
        out.push(`(${sql})`);
        break;
      }
      case 'op':
        out.push(tok.v === '&' ? '+' : tok.v === '!=' ? '<>' : tok.v);
        break;
      case 'word': {
        const upper = tok.v.toUpperCase();
        const next = tokens.slice(i + 1).find((x) => x.t !== 'space');
        const isCall = next?.t === 'op' && next.v === '(';
        if (!isCall) {
          out.push(tok.v);
          break;
        }
        if (upper === 'TODAY') {
          // TODAY() → today's date
          const open = tokens.indexOf(next!, i);
          const close = matchParen(tokens, open);
          if (close < 0) return { ok: false, error: 'TODAY( is missing its closing ).', pos: tok.pos };
          out.push('CAST(GETDATE() AS date)');
          i = close;
          break;
        }
        if (upper === 'ISBLANK') {
          const open = tokens.indexOf(next!, i);
          const close = matchParen(tokens, open);
          if (close < 0) return { ok: false, error: 'ISBLANK( is missing its closing ).', pos: tok.pos };
          const inner = translateFormula(
            tokens.slice(open + 1, close).map((x) => (x.t === 'ref' ? `[${x.v}]` : x.t === 'str' ? `"${x.v}"` : x.v)).join(''),
            resolveRef,
          );
          if (!inner.ok) return inner;
          out.push(`(${inner.tsql} IS NULL)`);
          i = close;
          break;
        }
        out.push(ALIASES[upper] ?? upper);
        break;
      }
    }
  }

  const depth = out.join('').split('').reduce((d, ch) => (ch === '(' ? d + 1 : ch === ')' ? d - 1 : d), 0);
  if (depth !== 0) return { ok: false, error: depth > 0 ? 'A ( is missing its closing ).' : 'There is a ) with no opening (.', pos: text.length };
  return { ok: true, tsql: out.join('').replace(/\s+/g, ' ').trim() };
}

/** [Field] names used in a formula (for dependency tracking and the editor's checks). */
export function formulaRefs(input: string): string[] {
  const tokens = tokenize(input);
  if (!Array.isArray(tokens)) return [];
  return [...new Set(tokens.filter((t) => t.t === 'ref').map((t) => t.v))];
}
