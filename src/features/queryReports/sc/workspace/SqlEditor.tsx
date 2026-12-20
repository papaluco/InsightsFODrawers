// SQL mode editor (brief screen 3: "A SQL editor with syntax highlighting, autocomplete from the Data Dictionary, and instant
// feedback from the browser parser (blocked or hidden fields underlined). The server checks everything again on Run.").
// CodeMirror 6 with the T-SQL dialect. Autocomplete reads the Data Dictionary (what the user may see) and the function
// catalog; the underlines come from the same compiler Run uses (engine/compiler.ts), so what is underlined is what is blocked.

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { autocompletion, closeCompletion, completionKeymap, type Completion, type CompletionContext, type CompletionResult } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { MSSQL, sql } from '@codemirror/lang-sql';
import { bracketMatching, indentOnInput, syntaxHighlighting, defaultHighlightStyle } from '@codemirror/language';
import { forceLinting, linter, lintGutter, type Diagnostic as CmDiagnostic } from '@codemirror/lint';
import { EditorState, Prec } from '@codemirror/state';
import { EditorView, highlightActiveLine, keymap, lineNumbers, placeholder } from '@codemirror/view';
import type { DictTable } from '../../engine/dictionary';
import { FUNCTION_CATALOG } from '../../engine/functions';
import type { Diagnostic } from '../../engine/types';
import type { PanelAudience } from '../../workspace/dataPanel';
import { panelFields } from '../../workspace/dataPanel';
import type { Dictionary } from '../../engine/dictionary';

export interface SqlEditorHandle {
  /** Inserts text at the cursor (the Data panel's fields and tables). */
  insert: (text: string) => void;
  focus: () => void;
}

interface Props {
  value: string;
  onChange?: (v: string) => void;
  readOnly?: boolean;
  diagnostics: Diagnostic[];
  dict: Dictionary;
  tables: DictTable[];
  audience: PanelAudience;
  onRun?: () => void;
  minHeight?: number;
  ariaLabel?: string;
}

const KEYWORDS = ['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'JOIN', 'LEFT JOIN', 'INNER JOIN', 'ON', 'AS', 'AND', 'OR', 'NOT', 'IN', 'LIKE', 'BETWEEN', 'IS NULL', 'IS NOT NULL', 'TOP', 'DISTINCT', 'UNION ALL', 'CASE WHEN', 'THEN', 'ELSE', 'END', 'WITH', 'ASC', 'DESC', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX'];

const STOP = new Set(['where', 'on', 'join', 'left', 'right', 'inner', 'outer', 'full', 'cross', 'group', 'order', 'having', 'union', 'with', 'select', 'set']);

/** alias (or table name) → table name, from the FROM and JOIN clauses typed so far. */
export function tablesInQuery(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const m of text.matchAll(/\b(?:FROM|JOIN)\s+(?:\[?dbo\]?\.)?\[?(\w+)\]?(?:\s+(?:AS\s+)?\[?(\w+)\]?)?/gi)) {
    const table = m[1];
    map.set(table.toLowerCase(), table);
    const alias = m[2];
    if (alias && !STOP.has(alias.toLowerCase())) map.set(alias.toLowerCase(), table);
  }
  return map;
}

/** Underlines for the compiler's diagnostics: at the reported offset, or at every use of the column or table named. */
export function diagnosticRanges(diags: Diagnostic[], text: string): Array<{ from: number; to: number; severity: 'error' | 'warning'; message: string }> {
  const out: Array<{ from: number; to: number; severity: 'error' | 'warning'; message: string }> = [];
  const word = (name: string) => [...text.matchAll(new RegExp(`(?<![\\w@])\\[?${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\]?(?![\\w])`, 'gi'))];
  for (const d of diags) {
    if (d.severity === 'info') continue;
    const severity = d.severity === 'warning' ? 'warning' : 'error';
    if (typeof d.offset === 'number') {
      const rest = /^[\w@#.[\]]+/.exec(text.slice(d.offset));
      out.push({ from: d.offset, to: d.offset + Math.max(1, rest?.[0].length ?? 1), severity, message: d.message });
    } else if (d.column && word(d.column).length) {
      for (const m of word(d.column)) out.push({ from: m.index!, to: m.index! + m[0].length, severity, message: d.message });
    } else if (d.table && word(d.table).length) {
      for (const m of word(d.table)) out.push({ from: m.index!, to: m.index! + m[0].length, severity, message: d.message });
    } else {
      const end = text.indexOf('\n');
      out.push({ from: 0, to: Math.max(1, end < 0 ? text.length : end), severity, message: d.message });
    }
  }
  return out;
}

function makeCompletionSource(get: () => { dict: Dictionary; tables: DictTable[]; audience: PanelAudience }) {
  return (context: CompletionContext): CompletionResult | null => {
    const word = context.matchBefore(/[\w.[\]@]*/);
    if (!word || (word.from === word.to && !context.explicit)) return null;
    const { dict, tables, audience } = get();
    const text = context.state.doc.toString();
    const columnsOf = (table: DictTable): Completion[] =>
      panelFields(dict, table, audience)
        .filter((f) => !f.raw)
        .map((f) => ({ label: f.column.name, type: 'property', detail: f.label === f.column.name ? f.tag ?? '' : `${f.label}${f.tag ? ` · ${f.tag}` : ''}`, info: f.description ?? undefined, boost: 1 }));

    const dot = word.text.lastIndexOf('.');
    if (dot >= 0) {
      const qualifier = word.text.slice(0, dot).replace(/[[\]]/g, '').toLowerCase();
      if (qualifier === 'dbo') {
        return { from: word.from + dot + 1, options: tables.map((t) => ({ label: t.name, type: 'class', detail: t.friendlyName })), validFor: /^\w*$/ };
      }
      const name = tablesInQuery(text).get(qualifier);
      const table = tables.find((t) => t.name.toLowerCase() === (name ?? qualifier).toLowerCase());
      return table ? { from: word.from + dot + 1, options: columnsOf(table), validFor: /^\w*$/ } : null;
    }

    const inQuery = [...new Set(tablesInQuery(text).values())].map((n) => tables.find((t) => t.name.toLowerCase() === n.toLowerCase())).filter((t): t is DictTable => !!t);
    const options: Completion[] = [
      ...inQuery.flatMap(columnsOf),
      ...tables.map((t): Completion => ({ label: t.name, type: 'class', detail: t.friendlyName, info: t.description ?? undefined, apply: `dbo.${t.name}` })),
      ...FUNCTION_CATALOG.map((f): Completion => ({
        label: f.name,
        type: 'function',
        detail: `${f.category} · ${f.args.map((a) => a.name).join(', ')}`,
        info: `${f.description}\nExample: ${f.example}`,
        apply: `${f.name}(`,
      })),
      ...KEYWORDS.map((k): Completion => ({ label: k, type: 'keyword', boost: -2 })),
    ];
    return { from: word.from, options, validFor: /^[\w@]*$/ };
  };
}

const theme = EditorView.theme({
  '&': { fontSize: '13.5px', backgroundColor: 'white', border: '1px solid #d1d5db', borderRadius: '4px' },
  '&.cm-focused': { outline: 'none', borderColor: '#665AD8', boxShadow: '0 0 0 1px #665AD8' },
  '.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', lineHeight: '1.55' },
  '.cm-gutters': { backgroundColor: '#f9fafb', color: '#9ca3af', border: 'none', borderRight: '1px solid #e5e7eb' },
  '.cm-activeLine': { backgroundColor: '#f5f3ff80' },
  '.cm-activeLineGutter': { backgroundColor: '#f5f3ff' },
  '.cm-tooltip': { border: '1px solid #e5e7eb', borderRadius: '6px', boxShadow: '0 8px 24px rgba(0,0,0,.12)' },
  '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: '#665AD8', color: 'white' },
  '.cm-completionInfo': { whiteSpace: 'pre-wrap', maxWidth: '320px' },
  '.cm-lintRange-error': { backgroundImage: 'none', textDecoration: 'underline wavy #dc2626', textUnderlineOffset: '3px' },
  '.cm-lintRange-warning': { backgroundImage: 'none', textDecoration: 'underline wavy #d97706', textUnderlineOffset: '3px' },
});

export const SqlEditor = forwardRef<SqlEditorHandle, Props>(function SqlEditor(
  { value, onChange, readOnly = false, diagnostics, dict, tables, audience, onRun, minHeight = 220, ariaLabel = 'SQL editor' },
  ref,
) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const live = useRef({ onChange, onRun, diagnostics, dict, tables, audience });
  live.current = { onChange, onRun, diagnostics, dict, tables, audience };

  useEffect(() => {
    if (!host.current) return;
    const v = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          history(),
          indentOnInput(),
          bracketMatching(),
          highlightActiveLine(),
          syntaxHighlighting(defaultHighlightStyle),
          sql({ dialect: MSSQL, upperCaseKeywords: true }),
          lintGutter(),
          linter((view) => {
            const text = view.state.doc.toString();
            return diagnosticRanges(live.current.diagnostics, text).map(
              (r): CmDiagnostic => ({ from: Math.min(r.from, text.length), to: Math.min(Math.max(r.to, r.from + 1), text.length), severity: r.severity, message: r.message }),
            );
          }, { delay: 0 }),
          autocompletion({ override: [makeCompletionSource(() => live.current)], icons: false }),
          placeholder('SELECT … FROM …'),
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
          EditorView.contentAttributes.of({ 'aria-label': ariaLabel, 'aria-multiline': 'true' }),
          // Ctrl/Cmd+Enter runs; Esc leaves the editor (so Tab can move on, WCAG 2.1.2).
          Prec.highest(keymap.of([{ key: 'Mod-Enter', run: (v) => { closeCompletion(v); live.current.onRun?.(); return true; } }])),
          keymap.of([...completionKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) live.current.onChange?.(u.state.doc.toString());
          }),
          theme,
          EditorView.theme({ '.cm-content, .cm-gutter': { minHeight: `${minHeight}px` } }),
        ],
      }),
    });
    view.current = v;
    return () => {
      v.destroy();
      view.current = null;
    };
    // The editor is created once; props reach it through `live` and the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly]);

  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);

  useEffect(() => {
    if (view.current) forceLinting(view.current);
  }, [diagnostics]);

  useImperativeHandle(ref, () => ({
    insert: (text) => {
      const v = view.current;
      if (!v) return;
      const sel = v.state.selection.main;
      v.dispatch({ changes: { from: sel.from, to: sel.to, insert: text }, selection: { anchor: sel.from + text.length } });
      v.focus();
    },
    focus: () => view.current?.focus(),
  }));

  return <div ref={host} data-testid="sql-editor" />;
});
