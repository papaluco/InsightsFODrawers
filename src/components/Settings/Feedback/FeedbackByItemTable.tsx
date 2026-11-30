import React, { useMemo, useState } from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { FeedbackRecord } from '../../../types/feedbackTypes';
import { getAreaLabel, getReasonDisplay, pct, helpfulColorClass } from './feedbackHelpers';
import {
  FeedbackArea,
  FeedbackItem,
  REPORTED_AREAS,
  classifyFeedback,
  getCatalogItems,
} from '../../../services/feedbackCatalog';
import { ReportPaging } from '../../InsightsReports/ReportPaging';

type SortKey = 'catalog' | 'label' | 'area' | 'helpful' | 'notHelpful' | 'total' | 'pctHelpful';

interface Props {
  data: FeedbackRecord[];
  /** Dashboard-level Area filter. When set, the table is locked to that area. */
  areaFilter: string;
  onItemClick: (itemKey: string, label: string) => void;
}

function CollapseChevron({ expanded }: { expanded: boolean }) {
  return (
    <svg
      className={`h-5 w-5 text-gray-500 transition-transform duration-200 ${expanded ? 'rotate-180' : 'rotate-0'}`}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.51a.75.75 0 01-1.08 0l-4.25-4.51a.75.75 0 01.02-1.06z"
        clipRule="evenodd"
      />
    </svg>
  );
}

/**
 * Every item in the product catalog (each KPI detail drawer, each Schoolie prompt, each dashboard)
 * with its feedback counts — including items nobody has rated yet, so coverage gaps are visible.
 */
const FeedbackByItemTable: React.FC<Props> = ({ data, areaFilter, onItemClick }) => {
  const [expanded, setExpanded] = useState(true);
  const [localArea, setLocalArea] = useState<string>('KpiDetail');
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: 'asc' | 'desc' }>({
    key: 'catalog',
    direction: 'asc',
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const area = areaFilter || localArea;
  const showAreaColumn = !area;

  const rows = useMemo(() => {
    const stats = new Map<string, { item: FeedbackItem; helpful: number; notHelpful: number; reasons: Map<string, number> }>();
    const blank = (item: FeedbackItem) => ({ item, helpful: 0, notHelpful: 0, reasons: new Map<string, number>() });

    // Start from the catalog so zero-feedback items still appear
    getCatalogItems(area as FeedbackArea | '').forEach(item => stats.set(item.key, blank(item)));

    data.forEach(r => {
      const { item } = classifyFeedback(r);
      if (area && item.area !== area) return;
      const cur = stats.get(item.key) ?? blank(item);
      if (r.feedbackValue === 'thumbs_up') cur.helpful++;
      else {
        cur.notHelpful++;
        (r.reasonCodes ?? []).forEach(c => cur.reasons.set(c, (cur.reasons.get(c) ?? 0) + 1));
      }
      stats.set(item.key, cur);
    });

    return [...stats.values()].map((s, catalogIndex) => {
      const total = s.helpful + s.notHelpful;
      const topReason = [...s.reasons.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      return {
        key: s.item.key,
        label: s.item.label,
        area: s.item.area,
        catalogIndex,
        helpful: s.helpful,
        notHelpful: s.notHelpful,
        total,
        pctHelpfulNum: total > 0 ? s.helpful / total : -1,
        topReason: topReason ? getReasonDisplay(topReason) : '',
      };
    });
  }, [data, area]);

  const sorted = useMemo(() => [...rows].sort((a, b) => {
    const val = (r: typeof rows[0]): string | number => {
      switch (sortConfig.key) {
        case 'catalog': return r.catalogIndex;
        case 'label': return r.label;
        case 'area': return getAreaLabel(r.area);
        case 'pctHelpful': return r.pctHelpfulNum;
        default: return r[sortConfig.key];
      }
    };
    const av = val(a), bv = val(b);
    if (av < bv) return sortConfig.direction === 'asc' ? -1 : 1;
    if (av > bv) return sortConfig.direction === 'asc' ? 1 : -1;
    return 0;
  }), [rows, sortConfig]);

  const paged = sorted.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const rated = rows.filter(r => r.total > 0).length;

  const handleSort = (key: SortKey) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc',
    }));
    setCurrentPage(1);
  };

  const SortChevron = ({ k }: { k: SortKey }) =>
    sortConfig.key === k
      ? sortConfig.direction === 'asc'
        ? <ChevronUp size={12} />
        : <ChevronDown size={12} />
      : null;

  const Th: React.FC<{ label: string; sortKey: SortKey; center?: boolean }> = ({ label, sortKey, center }) => (
    <th
      onClick={() => handleSort(sortKey)}
      className={`py-2.5 px-3 text-[11px] font-bold text-gray-400 uppercase tracking-wider cursor-pointer hover:text-gray-700 transition-colors ${center ? 'text-center' : 'text-left'}`}
    >
      <div className={`flex items-center gap-1 ${center ? 'justify-center' : ''}`}>
        {label}
        <SortChevron k={sortKey} />
      </div>
    </th>
  );

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
      <div className="flex w-full items-center justify-between px-5 py-4 hover:bg-gray-50 rounded-xl">
        <button
          type="button"
          onClick={() => setExpanded(prev => !prev)}
          className="min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          aria-expanded={expanded}
        >
          <div className="flex items-baseline gap-2">
            <h4 className="text-sm font-semibold text-gray-900">Feedback by Item</h4>
            <span className="text-xs text-gray-400">({rated} of {rows.length} items rated)</span>
          </div>
        </button>
        <div className="ml-4 flex shrink-0 items-center gap-3">
          {expanded && !areaFilter && (
            <select
              value={localArea}
              onClick={e => e.stopPropagation()}
              onChange={e => { setLocalArea(e.target.value); setCurrentPage(1); }}
              className="text-xs p-1.5 border border-gray-200 rounded-lg text-gray-700 focus:ring-1 focus:ring-indigo-500 outline-none"
            >
              <option value="">All Areas</option>
              {REPORTED_AREAS.map(a => <option key={a} value={a}>{getAreaLabel(a)}</option>)}
            </select>
          )}
          <button
            type="button"
            onClick={() => setExpanded(prev => !prev)}
            className="rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-label={expanded ? 'Collapse' : 'Expand'}
          >
            <CollapseChevron expanded={expanded} />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-gray-100">
          <div className="px-5 pt-4 pb-2">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <Th label="Item" sortKey="label" />
                    {showAreaColumn && <Th label="Area" sortKey="area" />}
                    <Th label="👍" sortKey="helpful" center />
                    <Th label="👎" sortKey="notHelpful" center />
                    <Th label="Total" sortKey="total" center />
                    <Th label="% Helpful" sortKey="pctHelpful" center />
                    <th className="py-2.5 px-3 text-[11px] font-bold text-gray-400 uppercase tracking-wider text-left">Top Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map(row => {
                    const clickable = row.total > 0;
                    return (
                      <tr
                        key={row.key}
                        onClick={clickable ? () => onItemClick(row.key, row.label) : undefined}
                        className={`border-b border-gray-50 transition-colors ${clickable ? 'hover:bg-indigo-50 cursor-pointer' : ''}`}
                      >
                        <td className="py-2.5 px-3 font-medium text-gray-800">{row.label}</td>
                        {showAreaColumn && <td className="py-2.5 px-3 text-gray-500">{getAreaLabel(row.area)}</td>}
                        <td className="py-2.5 px-3 text-center text-green-600 font-semibold">{row.helpful}</td>
                        <td className="py-2.5 px-3 text-center text-red-500 font-semibold">{row.notHelpful}</td>
                        <td className="py-2.5 px-3 text-center text-gray-700 font-semibold">{row.total}</td>
                        <td className="py-2.5 px-3 text-center">
                          {row.total > 0 ? (
                            <span className={`font-semibold ${helpfulColorClass(row.pctHelpfulNum)}`}>
                              {pct(row.helpful, row.total)}
                            </span>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-gray-500">{row.topReason || <span className="text-gray-300">—</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <ReportPaging
            currentPage={currentPage}
            totalItems={sorted.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={val => { setItemsPerPage(val); setCurrentPage(1); }}
            showAllOption={true}
          />
        </div>
      )}
    </div>
  );
};

export default FeedbackByItemTable;
