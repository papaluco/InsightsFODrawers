import React, { useEffect, useRef, useCallback } from 'react';
import {
  X,
  Clock,
  User,
  ChevronRight,
  History,
  Plus,
  Search,
} from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useStore } from '../../store/useStore';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { BenchmarkHistorySkeleton } from './BenchmarkHistorySkeleton';
import { useInfiniteHistory } from '../../hooks/benchmark/useInfiniteHistory';
import { ChangeItem, BenchMarkHistoryEntry } from '../../types';

interface HistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isHistoryEnabled: boolean;
}

const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp);
  return {
    date: date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    time: date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
};

const getActionIcon = (action: string) => {
  switch (action) {
    case 'Add':
      return <Plus className="w-4 h-4 text-purple-600 dark:text-purple-400" />;
    case 'Update':
      return <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />;
    default:
      return <Clock className="w-4 h-4 text-gray-600 dark:text-gray-400" />;
  }
};

const getActionColor = (action: string) => {
  switch (action) {
    case 'Add':
      return 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/40 dark:text-purple-300 dark:border-purple-800';
    case 'Update':
      return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-800';
    default:
      return 'bg-gray-50 dark:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700';
  }
};

// ------------------------------------------------------------------
// Individual row — memoised so the virtualizer doesn't re-render rows
// that haven't changed.
// ------------------------------------------------------------------
interface HistoryRowProps {
  entry: BenchMarkHistoryEntry;
  isExpanded: boolean;
  onToggle: (id: string) => void;
  measureRef: (el: Element | null) => void;
}

const HistoryRow: React.FC<HistoryRowProps> = React.memo(
  ({ entry, isExpanded, onToggle, measureRef }) => {
    const { date, time } = formatTimestamp(entry.timestamp);

    return (
      // `ref={measureRef}` lets TanStack Virtual measure the true height
      // of this row after every render — including after expand/collapse.
      <div ref={measureRef} className="pb-4">
        <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-1 border border-gray-200 dark:border-gray-700">
          {/* Entry Header */}
          <div className="flex items-center space-x-2">
            <button
              onClick={() => onToggle(entry.id)}
              className="p-1 hover:bg-gray-200 rounded transition-colors"
              title={isExpanded ? 'Collapse' : 'Expand'}
            >
              <ChevronRight
                className={`w-4 h-4 text-gray-500 dark:text-gray-400 transition-transform ${
                  isExpanded ? 'rotate-90' : ''
                }`}
              />
            </button>

            <div className="flex items-center space-x-1 pl-1">
              <User className="w-3 h-3 text-gray-400" />
              <span className="text-xs text-gray-600 dark:text-gray-400">
                <span className="font-medium text-gray-800 dark:text-gray-200 pl-[3px]">
                  {entry.user}
                </span>
                <span className="text-gray-400 mx-1 font-bold">•</span>
                {date} {time}
              </span>
            </div>
          </div>

          {/* Changes — only rendered when expanded */}
          {entry.changes && entry.changes.length > 0 && isExpanded && (
            <div className="space-y-2 mt-2">
              <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                Changes
              </h4>
              {entry.changes.map((change: ChangeItem, index: number) => (
                <div
                  key={index}
                  className="bg-white dark:bg-gray-800 rounded p-3 border border-gray-100 dark:border-gray-700"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                      {change.school}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {change.field}
                    </span>
                  </div>

                  <div className="flex items-center text-xs w-full">
                    <div className="flex items-center space-x-2">
                      {change.action === 'Update' && change.oldValue !== '' && (
                        <>
                          <span className="px-2 py-1 bg-red-50 dark:bg-red-900/40 text-red-700 dark:text-red-300 rounded border border-red-200 dark:border-red-800">
                            {change.oldValue}
                          </span>
                          <ChevronRight className="w-3 h-3 text-gray-400" />
                        </>
                      )}
                      <span className="px-2 py-1 bg-green-50 dark:bg-green-900/40 text-green-700 dark:text-green-300 rounded border border-green-200 dark:border-green-800">
                        {change.newValue}
                      </span>
                    </div>

                    <div className="ml-auto flex items-center space-x-2">
                      <span className="inline-flex items-center">
                        {getActionIcon(change.action || '')}
                      </span>
                      <span
                        className={`inline-flex items-center pr-[0.5rem] pl-1 py-1 rounded-full text-xs font-medium border ${getActionColor(
                          change.action || '',
                        )}`}
                      >
                        <span className="ml-1">{change.action}</span>
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  },
);

HistoryRow.displayName = 'HistoryRow';

// ------------------------------------------------------------------
// Main drawer
// ------------------------------------------------------------------
export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  isOpen,
  onClose,
  isHistoryEnabled,
}) => {
  const [searchTerm, setSearchTerm] = React.useState('');
  const { setHistoryEntry, darkMode, selectedYear } = useStore();

  const {
    data: historyData,
    isInitialLoading,
    isFetchingMore,
    totalCount,
    hasMore,
    loadMore,
  } = useInfiniteHistory(selectedYear || 0, 10, isHistoryEnabled);

  // Initialise with first entry expanded (mirrors original behaviour)
  const [expandedEntries, setExpandedEntries] = React.useState<Set<string>>(
    () => {
      return new Set<string>(
        historyData && historyData.length > 0
          ? [(historyData as BenchMarkHistoryEntry[])[0].id]
          : [],
      );
    },
  );

  // Scroll container ref — passed to the virtualizer as the scroll element
  const scrollRef = useRef<HTMLDivElement>(null);
  const autoLoadTriggered = useRef(false);

  // ------------------------------------------------------------------
  // Virtualizer setup
  // ------------------------------------------------------------------
  const rows = (historyData as BenchMarkHistoryEntry[] | undefined) ?? [];

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    // A generous initial estimate avoids large layout jumps on first render.
    // The actual height is measured via `measureElement` after each render.
    estimateSize: () => 56,
    // measureElement tells TanStack Virtual the real rendered height of each
    // row, including when it expands or collapses. This is what prevents the
    // overlap / height-inconsistency issues described in the ChatGPT report.
    measureElement: el => el?.getBoundingClientRect().height ?? 56,
    // Render a few extra rows above/below the viewport so expand animations
    // don't flash blank space.
    overscan: 5,
  });

  // Re-measure ALL rows whenever expandedEntries changes so the virtualizer
  // knows the new heights immediately — this is the key fix for overlap bugs.
  useEffect(() => {
    rowVirtualizer.measure();
  }, [expandedEntries, rowVirtualizer]);

  // ------------------------------------------------------------------
  // Infinite scroll: trigger loadMore when near the bottom
  // ------------------------------------------------------------------
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      if (
        scrollTop + clientHeight >= scrollHeight - 100 &&
        hasMore &&
        !isFetchingMore
      ) {
        loadMore();
      }
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, [loadMore, hasMore, isFetchingMore]);

  // Auto-load if the first batch doesn't fill the viewport
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || !hasMore || isFetchingMore || autoLoadTriggered.current)
      return;

    if (container.scrollHeight <= container.clientHeight) {
      autoLoadTriggered.current = true;
      loadMore();
    }
  }, [historyData, hasMore, isFetchingMore, loadMore]);

  // ------------------------------------------------------------------
  // Handlers
  // ------------------------------------------------------------------
  const toggleExpanded = useCallback((entryId: string) => {
    setExpandedEntries(prev => {
      const next = new Set(prev);
      if (next.has(entryId)) {
        next.delete(entryId);
      } else {
        next.add(entryId);
      }
      return next;
    });
  }, []);

  const handleClose = () => {
    onClose();
    setHistoryEntry([]);
  };

  if (!isOpen) return null;

  const totalHeight = rowVirtualizer.getTotalSize();
  const virtualItems = rowVirtualizer.getVirtualItems();

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 z-40 transition-opacity"
        onClick={handleClose}
      />

      {/* Drawer */}
      <div className="fixed right-0 top-0 h-full w-[48rem] bg-white dark:bg-gray-800 shadow-xl z-50 flex flex-col transform transition-transform">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
          <div className="flex items-center space-x-3">
            <History className="w-6 h-6 text-purple-600 dark:text-purple-400" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Benchmark Configuration History Log
            </h2>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {/* Search Box */}
        {/* <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search history entries..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-sm"
            />
          </div>
        </div> */}
        {/* Scrollable content */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-6"
          // Prevent layout shift — the virtualizer needs a stable scroll container
          style={{ contain: 'strict' }}
        >
          {isInitialLoading ? (
            <BenchmarkHistorySkeleton />
          ) : rows.length === 0 ? (
            <div className="text-center py-12">
              <Clock className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
                No History Yet
              </h3>
              <p className="text-gray-500 dark:text-gray-400">
                Changes to benchmark configurations will appear here.
              </p>
            </div>
          ) : (
            /**
             * Virtualizer outer container.
             *
             * The outer div gets the total height of ALL rows so the scrollbar
             * reflects the real content size. The inner div is absolutely
             * positioned and shifted to only paint the visible slice.
             *
             * This is the standard TanStack Virtual "absolute positioning" pattern:
             * https://tanstack.com/virtual/latest/docs/examples/react/dynamic
             */
            <div
              style={{
                height: totalHeight,
                width: '100%',
                position: 'relative',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${virtualItems[0]?.start ?? 0}px)`,
                }}
              >
                {virtualItems.map(virtualRow => {
                  const entry = rows[virtualRow.index];
                  return (
                    <HistoryRow
                      key={entry.id}
                      entry={entry}
                      isExpanded={expandedEntries.has(entry.id)}
                      onToggle={toggleExpanded}
                      // `data-index` is required by TanStack Virtual's measureElement
                      // so it knows which virtual row this DOM node belongs to.
                      measureRef={el => {
                        if (el) {
                          (el as HTMLElement).dataset.index = String(
                            virtualRow.index,
                          );
                          rowVirtualizer.measureElement(el);
                        }
                      }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Spinner shown below the virtual list while fetching the next page */}
          {isFetchingMore && (
            <div className="flex justify-center py-4">
              <LoadingSpinner
                size="lg"
                className={darkMode ? 'text-gray-400' : 'text-gray-500'}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 dark:border-gray-700 p-4 flex-shrink-0">
          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
            <span>
              Showing {rows.length} of {totalCount} entries
            </span>
            <span>
              Last updated:{' '}
              {rows.length > 0
                ? formatTimestamp(rows[0]?.timestamp).date
                : '----'}
            </span>
          </div>
        </div>
      </div>
    </>
  );
};
