import React from 'react';
import { useStore } from '../../../store/useStore';

export const DashboardHeaderSkeleton: React.FC = () => {
  const { darkMode } = useStore();

  return (
    <div className={`flex justify-between items-center py-4 px-6 ${darkMode ? 'bg-gray-900' : 'bg-white'}`}>
      {/* Left: Title skeleton */}
      <div className="flex items-center space-x-3">
        <div className={`w-8 h-8 rounded ${darkMode ? 'bg-gray-700' : 'bg-gray-300'} animate-pulse`} />
        <div className={`h-8 w-32 rounded ${darkMode ? 'bg-gray-700' : 'bg-gray-300'} animate-pulse`} />
      </div>

      {/* Right: Controls skeleton */}
      <div className="flex items-center space-x-4">
        <div className={`h-10 w-40 rounded ${darkMode ? 'bg-gray-700' : 'bg-gray-300'} animate-pulse`} />
        <div className={`h-10 w-40 rounded ${darkMode ? 'bg-gray-700' : 'bg-gray-300'} animate-pulse`} />
        <div className={`h-10 w-32 rounded ${darkMode ? 'bg-gray-700' : 'bg-gray-300'} animate-pulse`} />
        <div className={`h-10 w-10 rounded ${darkMode ? 'bg-gray-700' : 'bg-gray-300'} animate-pulse`} />
        <div className={`h-10 w-10 rounded ${darkMode ? 'bg-gray-700' : 'bg-gray-300'} animate-pulse`} />
      </div>
    </div>
  );
};
