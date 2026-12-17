import React from 'react';
import { GripVertical } from 'lucide-react';
import { KPI } from '../../types';
import { getKpiDisplayLabel } from '../../utility/kpiLabelMapper';

interface IKPIItemProps {
  kpi: KPI;
  darkMode: boolean;
  isDragging: boolean;
  onDragStart: (e: React.DragEvent<HTMLDivElement>, kpiId: string) => void;
  onDragEnd: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragLeave: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>, targetKpiId: string) => void;
  onVisibilityChange: (kpiId: string, isActive: boolean) => void;
}

const getUnitLabel = (unit: string): string => {
  if (unit === '%') return 'Percentage';
  if (unit === '$') return 'Currency';
  return 'Number';
};

export const KPIItem: React.FC<IKPIItemProps> = React.memo(({
  kpi,
  darkMode,
  isDragging,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  onVisibilityChange,
}) => {
  const displayLabel = getKpiDisplayLabel(kpi.name);
  const unitLabel = getUnitLabel(kpi.unit);

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, kpi.preferenceId)}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={(e) => onDrop(e, kpi.preferenceId)}
      className={`flex items-center justify-between p-4 rounded-lg cursor-move ${
        darkMode ? 'bg-gray-800 hover:bg-gray-700' : 'bg-white hover:bg-gray-50'
      } transition-colors`}
    >
      <div className="flex items-center space-x-3">
        <GripVertical className={`w-5 h-5 ${darkMode ? 'text-gray-600' : 'text-gray-400'}`} />
        <div>
          <h3 className={`text-sm font-medium ${darkMode ? 'text-white' : 'text-gray-900'}`}>
            {displayLabel}
          </h3>
          <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            {unitLabel}
          </p>
        </div>
      </div>
      <label className="relative inline-flex items-center cursor-pointer">
        <input
          type="checkbox"
          checked={kpi.isActive}
          onChange={() => onVisibilityChange(kpi.preferenceId, !kpi.isActive)}
          className="sr-only peer"
        />
        <div
          className={`
            w-11 h-6 rounded-full peer
            ${darkMode ? 'bg-gray-700 peer-checked:bg-indigo-600' : 'bg-gray-200 peer-checked:bg-indigo-600'}
            peer-focus:outline-none peer-focus:ring-4
            peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800
            peer-checked:after:translate-x-full
            peer-checked:after:border-white
            after:content-['']
            after:absolute
            after:top-[2px]
            after:left-[2px]
            after:bg-white
            after:border-gray-300
            after:border
            after:rounded-full
            after:h-5
            after:w-5
            after:transition-all
          `}
        />
      </label>
    </div>
  );
});

KPIItem.displayName = 'KPIItem';
