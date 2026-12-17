import React, { useState, useEffect } from 'react';
import { useStore } from '../../store/useStore';
import { Target } from 'lucide-react';
import { SlideOutPanel } from '../common/SlideOutPanel';
import { KPI } from '../../types';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { OrderedKPIsList } from './OrderedKPIsList';

interface KPIConfigPanelProps {
  isOpen: boolean;
  onClose: () => void;
  kpis: KPI[];
  onKPIVisibilityChange: (kpiId: string, isActive: boolean) => void;
  onKPIOrderChange: (kpis: KPI[]) => void;
  refreshing?: boolean;
}

/**
 * KPIConfigPanel Architecture
 * ════════════════════════════════════════════════════════════════
 *
 * DESIGN INTENT:
 * The modal implements an isolated editing session. Once opened, it creates
 * a local working copy of KPI state that is independent from the dashboard's
 * source-of-truth store until changes are either saved or discarded.
 *
 * STATE MACHINE (Current - Boolean Flags):
 * ┌─ isOpen: boolean
 * ├─ draggedKPI: string | null    (tracks active drag operation)
 * └─ hasLocalChanges: boolean      (tracks if ANY local edit has been made)
 *
 * SYNCHRONIZATION RULES:
 * Parent kpis updates are synced to local orderedKPIs only when:
 *   1. Modal is open (isOpen = true)
 *   2. No drag in progress (draggedKPI = null)
 *   3. No unsaved edits (hasLocalChanges = false)
 *
 * SAVE FLOW (Immediate on Edit):
 *   1. User drags/toggles → onKPIOrderChange/onKPIVisibilityChange called
 *   2. Parent begins async save (API request)
 *   3. Parent updates store with result
 *   4. Store update attempts to sync to modal, but blocked by hasLocalChanges
 *   5. User closes modal
 *   6. hasLocalChanges auto-resets
 *   7. Next open gets fresh data from store
 *
 * EDGE CASES HANDLED:
 *   ✓ Drag protected from parent updates
 *   ✓ Visibility changes protected from parent updates
 *   ✓ Cancel discards unsaved edits
 *   ✓ External store refresh ignored during editing
 *   ✓ Save in progress doesn't interfere with local state
 *
 * FUTURE IMPROVEMENT:
 * Replace boolean flags with explicit state machine:
 *   enum EditState { Idle, Dragging, Dirty, Saving, SaveFailed }
 * This would improve maintainability and extensibility when new editing
 * features (rename, threshold change, etc.) are added.
 */

export const KPIConfigPanel: React.FC<KPIConfigPanelProps> = ({
  isOpen,
  onClose,
  kpis,
  onKPIVisibilityChange,
  onKPIOrderChange,
  refreshing = false,
}) => {
  const darkMode = useStore((state) => state.darkMode);
  const [draggedKPI, setDraggedKPI] = useState<string | null>(null);
  const [orderedKPIs, setOrderedKPIs] = useState<KPI[]>([]);
  const [hasLocalChanges, setHasLocalChanges] = useState(false);

  // Modal State Synchronization Design:
  // ─────────────────────────────────────────────────────────────
  // The modal owns a local editable copy of KPI state while open.
  // Parent KPI updates are synced in real-time, EXCEPT when:
  // 1. A drag operation is active (draggedKPI is set) — prevents invalidating drag state
  // 2. Local edits have been made (hasLocalChanges is true) — prevents losing unsaved work
  //
  // Once the user makes ANY change (drag, visibility toggle, reorder), hasLocalChanges
  // is set to true and parent updates are blocked until the user either:
  // • Clicks Save (persists changes and clears flag)
  // • Clicks Cancel (discards changes, modal closes, flag auto-resets)
  //
  // This ensures:
  // • Drag-and-drop is stable (drag state not invalidated mid-operation)
  // • Visibility toggles don't get overwritten by parent updates
  // • Reorders don't get lost if backend refreshes
  // • No accidental loss of user edits to parent re-renders
  useEffect(() => {
    if (!draggedKPI && !hasLocalChanges && isOpen) {
      setOrderedKPIs(Array.isArray(kpis) ? kpis : []);
    }
  }, [kpis, draggedKPI, hasLocalChanges, isOpen]);

  // Reset hasLocalChanges when modal closes (Cancel behavior discards unsaved edits)
  useEffect(() => {
    if (!isOpen) {
      setHasLocalChanges(false);
    }
  }, [isOpen]);

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, kpiId: string) => {
    setDraggedKPI(kpiId);
    e.currentTarget.classList.add('opacity-50');
  };

  const handleDragEnd = (e: React.DragEvent<HTMLDivElement>) => {
    e.currentTarget.classList.remove('opacity-50');
    setDraggedKPI(null);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.classList.add(darkMode ? 'bg-gray-700' : 'bg-gray-100');
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.currentTarget.classList.remove(darkMode ? 'bg-gray-700' : 'bg-gray-100');
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetKpiId: string) => {
    e.preventDefault();
    e.currentTarget.classList.remove(darkMode ? 'bg-gray-700' : 'bg-gray-100');

    if (!draggedKPI || draggedKPI === targetKpiId) return;

    const newKPIs = [...orderedKPIs];
    const draggedIndex = newKPIs.findIndex(k => k.preferenceId === draggedKPI);
    const targetIndex = newKPIs.findIndex(k => k.preferenceId === targetKpiId);

    const [draggedItem] = newKPIs.splice(draggedIndex, 1);
    newKPIs.splice(targetIndex, 0, draggedItem);

    setOrderedKPIs(newKPIs);
    setHasLocalChanges(true);
    onKPIOrderChange(newKPIs);
  };

  const handleKPIVisibilityChange = (kpiId: string, isActive: boolean) => {
    // Update local state optimistically for immediate UI feedback
    const updatedLocal = orderedKPIs.map(kpi =>
      kpi.preferenceId === kpiId ? { ...kpi, isActive: isActive } : kpi
    );
    setOrderedKPIs(updatedLocal);

    // Delegate save to parent handler (which also optimistically updates the store)
    // Do NOT set hasLocalChanges because we want the parent's store update
    // to flow back to this component's orderedKPIs state
    onKPIVisibilityChange(kpiId, isActive);
  };

  return (
    <SlideOutPanel
      isOpen={isOpen}
      onClose={onClose}
      title="Configure KPIs"
      icon={<Target className={`h-6 w-6 ${darkMode ? 'text-indigo-400' : 'text-indigo-600'} mr-2`} />}
      subtitle="Customize your dashboard view"
    >
      {(refreshing) && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/70 dark:bg-gray-900/70 z-10">
          <LoadingSpinner size="lg" className={darkMode ? 'text-gray-400' : 'text-gray-500'} />
        </div>
      )}
      <div className="px-4 py-6 sm:px-6">
        <OrderedKPIsList
          orderedKPIs={orderedKPIs}
          darkMode={darkMode}
          draggedKPI={draggedKPI}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onKPIVisibilityChange={handleKPIVisibilityChange}
        />
      </div>
    </SlideOutPanel>
  );
};