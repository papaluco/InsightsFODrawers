// PROTOTYPE ONLY. The Insights header buttons for the prototype's own overlays: Compare
// (features/performanceComparison, NXT-77202) and Goals (features/goals, NXT-78505).
//
// Production's DashboardHeader has its own Compare button that opens production's overlay; it is
// hidden here (our fake user has no "Performance Comparison" permission) so the prototype's
// overlay is the one that opens. Buttons use the same classes as the header's other icon buttons.
import { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { GitCompareArrows, Goal } from 'lucide-react';
import { useStore } from '../store/useStore';
import { PerformanceComparisonOverlay } from '../features/performanceComparison/components/PerformanceComparisonOverlay';
import { GoalsOverlay } from '../features/goals/components/GoalsOverlay';

export const PrototypeHeaderActions = () => {
  const darkMode = useStore((state) => state.darkMode);
  const [isComparisonOpen, setIsComparisonOpen] = useState(false);
  const [isGoalsOpen, setIsGoalsOpen] = useState(false);
  const closeComparison = useCallback(() => setIsComparisonOpen(false), []);
  const closeGoals = useCallback(() => setIsGoalsOpen(false), []);

  const buttonClass = `p-2 rounded-lg ${
    darkMode ? 'bg-gray-800 text-gray-300 hover:bg-gray-700' : 'bg-white text-gray-700 hover:bg-gray-50'
  }`;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsComparisonOpen(true)}
        className={buttonClass}
        title="Compare"
        aria-label="Compare"
      >
        <GitCompareArrows className="w-5 h-5" />
      </button>
      <button
        type="button"
        onClick={() => setIsGoalsOpen(true)}
        className={buttonClass}
        title="Goals"
        aria-label="Goals"
      >
        <Goal className="w-5 h-5" />
      </button>
      {/* Portaled to the body so the overlays sit above the page and the production drawers */}
      {createPortal(
        <>
          <PerformanceComparisonOverlay isOpen={isComparisonOpen} onClose={closeComparison} />
          <GoalsOverlay isOpen={isGoalsOpen} onClose={closeGoals} />
        </>,
        document.body,
      )}
    </>
  );
};
