import React from 'react';
import { KPI } from '../../types';
import { KPIItem } from './KPIItem';

interface IOrderedKPIsListProps {
  orderedKPIs: KPI[];
  darkMode: boolean;
  draggedKPI: string | null;
  onDragStart: (e: React.DragEvent<HTMLDivElement>, kpiId: string) => void;
  onDragEnd: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragLeave: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>, targetKpiId: string) => void;
  onKPIVisibilityChange: (kpiId: string, isActive: boolean) => void;
}

export const OrderedKPIsList: React.FC<IOrderedKPIsListProps> = React.memo(({
  orderedKPIs,
  darkMode,
  draggedKPI,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  onKPIVisibilityChange,
}) => {
  return (
    <div className="space-y-2">
      {orderedKPIs.map((kpi) => (
        <KPIItem
          key={kpi.preferenceId}
          kpi={kpi}
          darkMode={darkMode}
          isDragging={draggedKPI === kpi.preferenceId}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          onVisibilityChange={onKPIVisibilityChange}
        />
      ))}
    </div>
  );
});

OrderedKPIsList.displayName = 'OrderedKPIsList';
