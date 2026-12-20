// Global dashboards (brief D2-D4, "Dashboard" saved object): pure rules for the dashboard's filters and its layout.
// Nothing here talks to the database or React. A dashboard filter flows into a widget by meaning: the District filter sets the districts a
// widget's query runs for, the Dates filter fills the widget's report parameter whose meaning is Date. A filter can apply to named widgets
// only (`appliesTo`). The layout is rows of cells on a 12-column grid, as in the brief; dragging only changes how it is edited.

import { defaultInputs, resolveParameters, type ParameterDef, type ParameterInput } from '../engine/parameters';
import type { DistrictCalendar } from '../engine/smartParameters';
import type { ParameterValue } from '../engine/types';

export interface DashboardFilter {
  name: string;
  label: string;
  type: 'dateRange' | 'multiSelect';
  semantic: 'Date' | 'District';
  default: { smart: string } | 'all' | number[];
  /** 'all' or the ids of the widgets it applies to. */
  appliesTo: 'all' | string[];
}

export interface DashboardCell { span: number; widgetId: string; /** Replaces the widget's own title on this dashboard. */ title?: string }
export interface DashboardRow { cells: DashboardCell[] }
export interface DashboardLayout { columns: 12; rows: DashboardRow[] }

export interface FilterValues {
  /** The Dates filter: a smart date range id such as "Last30Days". */
  dateSmart: string | null;
  /** The District filter: every district, or the chosen ones. */
  districts: number[] | 'all';
}

export function defaultFilterValues(filters: DashboardFilter[]): FilterValues {
  const date = filters.find((f) => f.semantic === 'Date');
  const district = filters.find((f) => f.semantic === 'District');
  return {
    dateSmart: date && typeof date.default === 'object' && !Array.isArray(date.default) ? date.default.smart : null,
    districts: district && Array.isArray(district.default) ? district.default : 'all',
  };
}

const applies = (f: DashboardFilter | undefined, widgetId: string): boolean => !!f && (f.appliesTo === 'all' || f.appliesTo.includes(widgetId));

export interface WidgetScope {
  regionIds: number[];
  parameters: Record<string, ParameterValue>;
  missing: string[];
  /** What the dashboard's filters changed for this widget. */
  appliedFilters: string[];
  /** Filters the dashboard has that don't apply to this widget (left out of it, or its data has nothing to filter), for its footer. */
  notApplied: string[];
}

/** The districts and parameter values one widget's query runs with. */
export function scopeForWidget(i: {
  filters: DashboardFilter[];
  values: FilterValues;
  widgetId: string;
  report: { parameters: ParameterDef[]; regionIds: number[] };
  /** Every district the Global user can pick. */
  allRegionIds: number[];
  calendarFor: (regionId: number) => DistrictCalendar;
  now: Date;
}): WidgetScope {
  const district = i.filters.find((f) => f.semantic === 'District');
  const date = i.filters.find((f) => f.semantic === 'Date');
  const applied: string[] = [];
  const notApplied: string[] = [];
  let regionIds = i.report.regionIds.length ? i.report.regionIds : i.allRegionIds;
  if (applies(district, i.widgetId)) {
    regionIds = i.values.districts === 'all' ? i.allRegionIds : i.values.districts.length ? i.values.districts : i.allRegionIds;
    applied.push(district!.label);
  } else if (district) notApplied.push(district.label);
  const inputs: Record<string, ParameterInput> = { ...defaultInputs(i.report.parameters) };
  if (applies(date, i.widgetId) && i.values.dateSmart) {
    const dateParam = i.report.parameters.find((p) => p.type === 'dateRange' && p.semantic === 'Date');
    if (dateParam) {
      inputs[dateParam.name] = { smart: i.values.dateSmart };
      applied.push(date!.label);
    } else notApplied.push(date!.label);
  } else if (date) notApplied.push(date.label);
  const resolved = resolveParameters(i.report.parameters, inputs, i.calendarFor(regionIds[0]), i.now);
  return { regionIds, parameters: resolved.values, missing: resolved.missing.map((m) => m.name), appliedFilters: applied, notApplied };
}

// --- Layout --------------------------------------------------------------------------------------------------
export const EMPTY_LAYOUT: DashboardLayout = { columns: 12, rows: [] };
export const MIN_SPAN = 2;

const total = (row: DashboardRow) => row.cells.reduce((a, c) => a + c.span, 0);

/** Equal spans across 12 columns (the remainder goes to the last cells). */
function even(cells: DashboardCell[]): DashboardCell[] {
  const n = cells.length;
  const base = Math.floor(12 / n);
  const extra = 12 - base * n;
  return cells.map((c, i) => ({ ...c, span: base + (i >= n - extra ? 1 : 0) }));
}

/** Drops empty rows and re-spreads a row that holds more than 12 columns. */
export function normalize(layout: DashboardLayout): DashboardLayout {
  const rows = layout.rows.filter((r) => r.cells.length > 0).map((r) => (total(r) > 12 ? { cells: even(r.cells) } : r));
  return { columns: 12, rows };
}

/** "Dates apply to 2 of 4 widgets.": the one line the filter bar uses everywhere (Prompt 6 item 52). */
export function filterLine(filters: DashboardFilter[], widgetTotal: number): string {
  return filters.map((f) => `${f.label} apply to ${f.appliesTo === 'all' ? widgetTotal : Math.min(f.appliesTo.length, widgetTotal)} of ${widgetTotal} widgets.`).join(' ');
}

export const cellCount = (layout: DashboardLayout) => layout.rows.reduce((a, r) => a + r.cells.length, 0);
export const widgetIds = (layout: DashboardLayout) => [...new Set(layout.rows.flatMap((r) => r.cells.map((c) => c.widgetId)))];

/** D4 "Add widget": a new row at the bottom, or next to the last widget (the last row shares the width evenly). */
export function addWidget(layout: DashboardLayout, widgetId: string, placement: 'newRow' | 'nextToLast'): DashboardLayout {
  const cell: DashboardCell = { span: 12, widgetId };
  const last = layout.rows[layout.rows.length - 1];
  if (placement === 'nextToLast' && last && last.cells.length < 4) {
    const room = 12 - total(last);
    if (room >= MIN_SPAN) return normalize({ ...layout, rows: [...layout.rows.slice(0, -1), { cells: [...last.cells, { ...cell, span: room }] }] });
    return normalize({ ...layout, rows: [...layout.rows.slice(0, -1), { cells: even([...last.cells, cell]) }] });
  }
  return { ...layout, rows: [...layout.rows, { cells: [cell] }] };
}

export interface CellRef { row: number; cell: number }
export type DropTarget = { kind: 'cell'; row: number; index: number } | { kind: 'newRow'; row: number };

/** Moves a widget to another place: into a row at an index (the row shares its width evenly if it is full), or into a new row. */
export function moveCell(layout: DashboardLayout, from: CellRef, to: DropTarget): DashboardLayout {
  const src = layout.rows[from.row]?.cells[from.cell];
  if (!src) return layout;
  const rows = layout.rows.map((r) => ({ cells: [...r.cells] }));
  rows[from.row].cells.splice(from.cell, 1);
  let moved: DashboardCell = { ...src };
  if (to.kind === 'newRow') {
    moved = { ...moved, span: 12 };
    // The target row index was counted before the removal; a source row that empties shifts later rows up.
    const emptied = rows[from.row].cells.length === 0 && from.row < to.row ? 1 : 0;
    rows.splice(to.row - emptied, 0, { cells: [moved] });
  } else {
    const target = rows[to.row];
    if (!target) return layout;
    const index = Math.min(to.index, target.cells.length);
    target.cells.splice(index, 0, moved);
    if (total(target) > 12) target.cells = even(target.cells);
  }
  return normalize({ columns: 12, rows });
}

/** The keyboard way to move a widget (drag and drop is the pointer way): one place earlier or later, crossing into the next or previous row at a row's end. */
export function nudgeCell(layout: DashboardLayout, at: CellRef, dir: -1 | 1): DashboardLayout {
  const row = layout.rows[at.row];
  if (!row) return layout;
  if (dir === -1) {
    if (at.cell > 0) return moveCell(layout, at, { kind: 'cell', row: at.row, index: at.cell - 1 });
    if (at.row > 0) return moveCell(layout, at, { kind: 'cell', row: at.row - 1, index: layout.rows[at.row - 1].cells.length });
    return layout;
  }
  if (at.cell < row.cells.length - 1) return moveCell(layout, at, { kind: 'cell', row: at.row, index: at.cell + 2 });
  if (at.row < layout.rows.length - 1) return moveCell(layout, at, { kind: 'cell', row: at.row + 1, index: 0 });
  return layout;
}

/**
 * Resizing keeps every cell at least MIN_SPAN wide and the row within 12. In a full row the neighbours give or take the difference
 * (right-hand side first, then left); in a row with room the cell just grows into it.
 */
export function resizeCell(layout: DashboardLayout, at: CellRef, span: number): DashboardLayout {
  const row = layout.rows[at.row];
  if (!row?.cells[at.cell]) return layout;
  const n = row.cells.length;
  const t = total(row);
  const others = t - row.cells[at.cell].span;
  const max = n > 1 && t === 12 ? 12 - MIN_SPAN * (n - 1) : 12 - others;
  const wanted = Math.max(MIN_SPAN, Math.min(span, max));
  const cells = row.cells.map((c, i) => (i === at.cell ? { ...c, span: wanted } : c));
  if (n > 1 && t === 12) {
    let diff = 12 - total({ cells });
    const order = [...Array(n).keys()].filter((i) => i !== at.cell).sort((x, y) => (x > at.cell ? x - n : x) - (y > at.cell ? y - n : y)).sort((x, y) => Number(y > at.cell) - Number(x > at.cell));
    for (const i of order) {
      if (diff === 0) break;
      const next = Math.max(MIN_SPAN, cells[i].span + diff);
      diff -= next - cells[i].span;
      cells[i] = { ...cells[i], span: next };
    }
  }
  return normalize({ columns: 12, rows: layout.rows.map((r, i) => (i === at.row ? { cells } : r)) });
}

export function removeCell(layout: DashboardLayout, at: CellRef): DashboardLayout {
  return normalize({ columns: 12, rows: layout.rows.map((r, i) => (i === at.row ? { cells: r.cells.filter((_, k) => k !== at.cell) } : r)) });
}

export function setCellTitle(layout: DashboardLayout, at: CellRef, title: string): DashboardLayout {
  const t = title.trim();
  return { ...layout, rows: layout.rows.map((r, i) => (i === at.row ? { cells: r.cells.map((c, k) => (k === at.cell ? (t ? { ...c, title: t } : { span: c.span, widgetId: c.widgetId }) : c)) } : r)) };
}

/** For the unsaved-changes check. */
export const layoutSnapshot = (name: string, description: string, layout: DashboardLayout, filters: DashboardFilter[]): string => JSON.stringify([name, description, layout, filters]);
