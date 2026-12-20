// Shared pieces of the Global dashboards screens: the filter bar, the 12-column canvas and the data every dashboard screen needs.

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BACKGROUND_REGION_IDS, DEMO_DISTRICTS } from '../../../access/personas';
import { demoNow } from '../../../engine/demoClock';
import { DATE_SMART_CHOICES } from '../../../engine/parameters';
import type { DistrictCalendar } from '../../../engine/smartParameters';
import type { DashboardDetail, DashboardReportRow, DashboardWidgetRow } from '../../../service/adminService';
import { loadDistrictChoices, useDictionary, type DistrictChoice } from '../../../workspace/hooks';
import { scopeForWidget, type DashboardFilter, type DashboardLayout, type FilterValues, type WidgetScope } from '../../../workspace/dashboard';
import { DistrictPicker } from '../../workspace/DistrictPicker';
import { ScSelect } from '../../ui/ScForm';

export const MAIN_IDS = DEMO_DISTRICTS.map((d) => d.regionId);
export const ALL_REGION_IDS = [...MAIN_IDS, ...BACKGROUND_REGION_IDS];

// Static class names so Tailwind keeps them.
export const COL_SPAN = ['', 'col-span-1', 'col-span-2', 'col-span-3', 'col-span-4', 'col-span-5', 'col-span-6', 'col-span-7', 'col-span-8', 'col-span-9', 'col-span-10', 'col-span-11', 'col-span-12'];

/** The dictionary and districts the dashboard screens share. */
export function useDashboardData() {
  const { dict, calendars, error } = useDictionary();
  const [districts, setDistricts] = useState<DistrictChoice[]>([]);
  useEffect(() => {
    if (dict) void loadDistrictChoices(dict, ALL_REGION_IDS, demoNow()).then(setDistricts).catch(() => undefined);
  }, [dict]);
  return { dict, calendars, districts, error };
}

export function calendarFor(calendars: DistrictCalendar[]) {
  return (regionId: number): DistrictCalendar =>
    calendars.find((c) => c.regionId === regionId) ?? { regionId, timeZone: 'America/Chicago', schoolYears: [{ label: 'SY 2026–27', start: '2026-08-12', end: '2027-05-27' }] };
}

/** Where each widget's query runs and with which parameter values, from the dashboard's filters. */
export function useWidgetScopes(detail: DashboardDetail | null, filters: DashboardFilter[], values: FilterValues, calendars: DistrictCalendar[]) {
  return useMemo(() => {
    const out = new Map<string, WidgetScope>();
    if (!detail) return out;
    const reports = new Map(detail.reports.map((r) => [r.id, r]));
    for (const w of detail.widgets) {
      const report = reports.get(w.queryReportId);
      out.set(w.id, scopeForWidget({
        filters, values, widgetId: w.id, report: { parameters: report?.parameters ?? [], regionIds: report?.regionIds ?? [] },
        allRegionIds: ALL_REGION_IDS, calendarFor: calendarFor(calendars), now: demoNow(),
      }));
    }
    return out;
  }, [detail, filters, values, calendars]);
}

export const indexWidgets = (detail: DashboardDetail | null) => ({
  widgets: new Map<string, DashboardWidgetRow>((detail?.widgets ?? []).map((w) => [w.id, w])),
  reports: new Map<string, DashboardReportRow>((detail?.reports ?? []).map((r) => [r.id, r])),
});

/** The dashboard's filters across the top (D3): Dates and Districts. They apply to every widget unless a widget is left out. */
export function FilterBar({ filters, values, onChange, districts, disabled }: {
  filters: DashboardFilter[];
  values: FilterValues;
  onChange: (v: FilterValues) => void;
  districts: DistrictChoice[];
  disabled?: boolean;
}) {
  const date = filters.find((f) => f.semantic === 'Date');
  const district = filters.find((f) => f.semantic === 'District');
  if (!date && !district) return null;
  return (
    <div role="group" aria-label="Dashboard filters" className="flex flex-wrap items-end gap-4 rounded border border-gray-200 bg-white px-4 py-3">
      {date && (
        <ScSelect label={date.label} className="w-[220px]" value={values.dateSmart ?? ''} disabled={disabled} onChange={(e) => onChange({ ...values, dateSmart: e.target.value })}>
          {DATE_SMART_CHOICES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </ScSelect>
      )}
      {district && (
        <DistrictPicker
          choices={districts}
          regionIds={values.districts === 'all' ? [] : values.districts}
          allDistricts={values.districts === 'all'}
          mainIds={MAIN_IDS}
          onChange={(ids, all) => onChange({ ...values, districts: all ? 'all' : ids })}
        />
      )}
      <p className="pb-2 text-[12px] text-gray-600">
        {date && date.appliesTo !== 'all' ? `Dates apply to ${date.appliesTo.length} of the widgets. ` : ''}Filters narrow every widget whose data has that meaning.
      </p>
    </div>
  );
}

/** Rows of cells on the 12-column grid. `renderCell` draws each cell (a live widget, or the editor's frame around one). */
export function Canvas({ layout, renderCell, between }: {
  layout: DashboardLayout;
  renderCell: (cell: DashboardLayout['rows'][number]['cells'][number], at: { row: number; cell: number }) => ReactNode;
  /** Drawn before each row and after the last (the editor's "drop here for a new row"). */
  between?: (row: number) => ReactNode;
}) {
  return (
    <div className="space-y-4">
      {layout.rows.map((r, ri) => (
        <div key={ri}>
          {between?.(ri)}
          <div className="grid grid-cols-12 gap-4">
            {r.cells.map((c, ci) => <div key={`${c.widgetId}-${ci}`} className={`${COL_SPAN[Math.min(12, Math.max(1, c.span))]} min-w-0`}>{renderCell(c, { row: ri, cell: ci })}</div>)}
          </div>
        </div>
      ))}
      {between?.(layout.rows.length)}
    </div>
  );
}
