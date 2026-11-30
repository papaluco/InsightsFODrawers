import React, { useMemo, useState } from 'react';
import { AlertTriangle, Star } from 'lucide-react';
import { FeedbackRecord } from '../../../types/feedbackTypes';
import { classifyFeedback, getItemFullLabel } from '../../../services/feedbackCatalog';
import { ReportPaging } from '../../InsightsReports/ReportPaging';
import { HELPFUL_HIGH_PCT, HELPFUL_LOW_PCT } from './feedbackHelpers';

interface Props {
  data: FeedbackRecord[];
  /** Called with the clicked item's key */
  onPromptClick: (itemKey: string) => void;
}

const LOW_THRESHOLD = HELPFUL_LOW_PCT;
const HIGH_THRESHOLD = HELPFUL_HIGH_PCT;

/**
 * Minimum responses an item needs before it is ranked. Defaults to 1 because volume is low and an
 * item may get only one rating a year; reviewers can raise it to hide single-response noise.
 */
const MIN_RESPONSE_OPTIONS = [1, 2, 3, 5, 10];

type Mode = 'low' | 'high';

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

const LowPerformingPrompts: React.FC<Props> = ({ data, onPromptClick }) => {
  const [expanded, setExpanded] = useState(true);
  const [mode, setMode] = useState<Mode>('low');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [minResponses, setMinResponses] = useState(1);

  const isLow = mode === 'low';

  const promptStats = useMemo(() => {
    const map = new Map<string, { name: string; helpful: number; total: number }>();
    data.forEach(r => {
      const { item } = classifyFeedback(r);
      const cur = map.get(item.key) ?? { name: getItemFullLabel(item), helpful: 0, total: 0 };
      cur.total++;
      if (r.feedbackValue === 'thumbs_up') cur.helpful++;
      map.set(item.key, cur);
    });
    return [...map.entries()]
      .filter(([, d]) => d.total >= minResponses)
      .map(([key, d]) => ({
        key,
        name: d.name,
        pctHelpful: Math.round((d.helpful / d.total) * 100),
        pctNotHelpful: Math.round(((d.total - d.helpful) / d.total) * 100),
        total: d.total,
      }));
  }, [data, minResponses]);

  const displayed = isLow
    ? promptStats.filter(p => p.pctHelpful < LOW_THRESHOLD).sort((a, b) => a.pctHelpful - b.pctHelpful)
    : promptStats.filter(p => p.pctHelpful >= HIGH_THRESHOLD).sort((a, b) => b.pctHelpful - a.pctHelpful);

  // Keep the page in range when filters shrink the list
  const pageCount = Math.max(1, Math.ceil(displayed.length / itemsPerPage));
  const safePage = Math.min(currentPage, pageCount);
  const paged = displayed.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
      <div className="flex w-full items-center justify-between px-5 py-4 hover:bg-gray-50 rounded-xl">
        <button
          type="button"
          onClick={() => setExpanded(prev => !prev)}
          className="min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          aria-expanded={expanded}
        >
          <div className="flex items-center gap-2">
            {isLow
              ? <AlertTriangle size={15} className="text-amber-500" />
              : <Star size={15} className="text-green-500" />
            }
            <h4 className="text-sm font-semibold text-gray-900">
              {isLow ? 'Low Performing Items' : 'High Performing Items'}
            </h4>
            <span className="text-xs text-gray-400">
              {isLow ? `(below ${LOW_THRESHOLD}%)` : `(${HIGH_THRESHOLD}% and above)`}
            </span>
          </div>
        </button>
        <div className="ml-4 flex shrink-0 items-center gap-3">
          {expanded && (
            <label className="flex items-center gap-1.5 text-xs text-gray-500" title="Only rank items with at least this many responses">
              Min. responses
              <select
                value={minResponses}
                onClick={e => e.stopPropagation()}
                onChange={e => { setMinResponses(Number(e.target.value)); setCurrentPage(1); }}
                className="text-xs p-1.5 border border-gray-200 rounded-lg text-gray-700 focus:ring-1 focus:ring-indigo-500 outline-none"
              >
                {MIN_RESPONSE_OPTIONS.map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          )}
          <div className="flex rounded-lg border border-gray-200 overflow-hidden text-xs">
            <button
              onClick={e => { e.stopPropagation(); setMode('low'); setCurrentPage(1); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 font-medium transition-colors ${
                isLow ? 'bg-red-500 text-white' : 'bg-white text-gray-500 hover:bg-gray-50'
              }`}
            >
              <AlertTriangle size={11} />
              Low
            </button>
            <button
              onClick={e => { e.stopPropagation(); setMode('high'); setCurrentPage(1); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 font-medium transition-colors border-l border-gray-200 ${
                !isLow ? 'bg-green-500 text-white' : 'bg-white text-gray-500 hover:bg-gray-50'
              }`}
            >
              <Star size={11} />
              High
            </button>
          </div>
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
        <div className={`px-5 pt-4 ${displayed.length ? 'pb-2' : 'pb-5'}`}>
          {!displayed.length ? (
            <div className={`py-4 text-sm ${isLow ? 'text-green-600' : 'text-gray-400 italic'}`}>
              {isLow
                ? 'All items are performing above threshold.'
                : 'No items have reached the high performance threshold yet.'
              }
            </div>
          ) : (
            <div>
              <p className="text-xs text-gray-500 mb-3">
                {isLow
                  ? 'The following items are underperforming based on user feedback:'
                  : 'The following items are exceeding the helpfulness benchmark:'
                }
              </p>
              {/* Same table styling as the Schoolie Prompt Version Analysis table beside it */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <th className="py-2.5 px-3 text-[11px] font-bold text-gray-400 uppercase tracking-wider text-left">Item</th>
                      <th className="py-2.5 px-3 text-[11px] font-bold text-gray-400 uppercase tracking-wider text-center">Responses</th>
                      <th className="py-2.5 px-3 text-[11px] font-bold text-gray-400 uppercase tracking-wider text-center">
                        {isLow ? '% Not Helpful' : '% Helpful'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.map(item => (
                      <tr
                        key={item.key}
                        onClick={() => onPromptClick(item.key)}
                        className="border-b border-gray-50 hover:bg-indigo-50 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-3 font-medium text-gray-800">{item.name}</td>
                        <td className="py-2.5 px-3 text-center text-gray-700 font-semibold">{item.total}</td>
                        <td className="py-2.5 px-3 text-center">
                          {isLow
                            ? <span className="font-semibold text-red-500">{item.pctNotHelpful}%</span>
                            : <span className="font-semibold text-green-600">{item.pctHelpful}%</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
          {displayed.length > 0 && (
            <ReportPaging
              currentPage={safePage}
              totalItems={displayed.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={val => { setItemsPerPage(val); setCurrentPage(1); }}
              showAllOption={false}
            />
          )}
        </div>
      )}
    </div>
  );
};

export default LowPerformingPrompts;
