import React from 'react';
import { useStore } from '../../../store/useStore';

interface PerformanceTrendsSkeletonProps {
  height?: number;
}

export const PerformanceTrendsSkeleton: React.FC<PerformanceTrendsSkeletonProps> = ({
  height = 400,
}) => {
  const { darkMode } = useStore();
  const yAxisLabels = [100, 75, 50, 25, 0];
  const gridLinePositions = [100, 75, 50, 25, 0];

  // Variable bar heights to mimic actual chart data pattern (12 months)
  const barHeights = [45, 62, 55, 68, 50, 72, 60, 58, 65, 70, 55, 48];

  // Benchmark line path - creates a curved line pattern
  // Using SVG path-like coordinates to represent a smooth curve
  const benchmarkPath = 'M 0 50 Q 25 45 50 48 T 100 55';

  const skeletonColor = darkMode ? 'rgb(107, 114, 128)' : 'rgb(209, 213, 219)';
  const skeletonColorLight = darkMode ? 'rgba(107, 114, 128, 0.5)' : 'rgba(209, 213, 219, 0.7)';

  return (
    <div
      className={`rounded-lg shadow-sm border p-6 ${
        darkMode
          ? 'bg-gray-800 border-gray-700'
          : 'bg-white border-gray-200'
      }`}
    >
      {/* Header skeleton */}
      <div className="mb-6">
        <div
          className={`h-6 rounded animate-pulse ${
            darkMode ? 'bg-gray-600' : 'bg-gray-300'
          }`}
          style={{ width: '200px', marginBottom: '8px' }}
        />
      </div>

      {/* Chart container - mimics recharts layout */}
      <div
        style={{
          height: `${height}px`,
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Top margin */}
        <div style={{ height: '30px', flex: '0 0 auto' }} />

        {/* Main chart area */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            position: 'relative',
          }}
        >
          {/* Y-axis area */}
          <div
            style={{
              width: '50px',
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              paddingRight: '8px',
              fontSize: '12px',
              color: darkMode ? '#9ca3af' : '#6b7280',
            }}
          >
            {/* Y-axis tick labels - skeleton placeholders */}
            {yAxisLabels.map((label) => (
              <div
                key={`y-label-${label}`}
                style={{
                  opacity: 0.4,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  height: '1px',
                }}
              >
                <div
                  className={`animate-pulse ${
                    darkMode ? 'bg-gray-600' : 'bg-gray-300'
                  }`}
                  style={{
                    width: '24px',
                    height: '10px',
                    borderRadius: '2px',
                  }}
                />
              </div>
            ))}

            {/* Y-axis title skeleton */}
            <div
              className={`absolute animate-pulse ${
                darkMode ? 'bg-gray-600' : 'bg-gray-300'
              }`}
              style={{
                width: '4px',
                height: '50px',
                left: '-15px',
                top: '50%',
                transform: 'translateY(-50%)',
                borderRadius: '2px',
              }}
            />
          </div>

          {/* Chart plot area */}
          <div
            style={{
              flex: 1,
              position: 'relative',
              marginRight: '20px',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-around',
              paddingBottom: '20px',
            }}
          >
            {/* Background grid lines */}
            {gridLinePositions.map((position) => {
              const topPercent = 100 - position;
              const gridColor = darkMode ? 'rgba(107, 114, 128, 0.15)' : 'rgba(209, 213, 219, 0.3)';
              return (
                <div
                  key={`grid-${position}`}
                  style={{
                    position: 'absolute',
                    top: `${topPercent}%`,
                    left: 0,
                    right: 0,
                    height: '1px',
                    backgroundImage: `repeating-linear-gradient(90deg, transparent, transparent 3px, ${gridColor} 3px, ${gridColor} 5px)`,
                    zIndex: 0,
                  }}
                />
              );
            })}

            {/* Benchmark line - full width curved line in gray */}
            <svg
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                zIndex: 1,
                pointerEvents: 'none',
              }}
              preserveAspectRatio="none"
              viewBox="0 0 100 100"
            >
              {/* Benchmark curve line */}
              <path
                d="M 0 50 Q 15 42 30 45 T 60 52 T 100 58"
                stroke={skeletonColor}
                strokeWidth="1.5"
                fill="none"
                opacity="0.6"
                vectorEffect="non-scaling-stroke"
              />
              {/* Benchmark line markers */}
              {[0, 30, 60, 100].map((x) => {
                // Calculate corresponding Y value on the curve (approximate)
                let y = 50;
                if (x < 30) y = 50 + (x / 30) * -8;
                else if (x < 60) y = 42 + ((x - 30) / 30) * 10;
                else y = 52 + ((x - 60) / 40) * 6;

                return (
                  <circle
                    key={`benchmark-marker-${x}`}
                    cx={x}
                    cy={y}
                    r="1.5"
                    fill={skeletonColor}
                    opacity="0.6"
                  />
                );
              })}
            </svg>

            {/* Data bars - variable heights in gray skeleton color */}
            {barHeights.map((heightPercent, idx) => (
              <div
                key={`bar-${idx}`}
                className="animate-pulse"
                style={{
                  width: `${(100 / barHeights.length - 1) / 3}%`,
                  height: `${heightPercent}%`,
                  backgroundColor: skeletonColorLight,
                  borderRadius: '2px',
                  zIndex: 2,
                }}
              />
            ))}
          </div>

          {/* Right margin */}
          <div style={{ width: '10px', flex: '0 0 auto' }} />
        </div>

        {/* Bottom margin for X-axis and legend */}
        <div
          style={{
            height: '80px',
            flex: '0 0 auto',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            paddingTop: '20px',
          }}
        >
          {/* X-axis month labels - skeleton placeholders */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-around',
              flex: 1,
            }}
          >
            {barHeights.map((_, idx) => (
              <div
                key={`month-${idx}`}
                className={`animate-pulse ${
                  darkMode ? 'bg-gray-600' : 'bg-gray-300'
                }`}
                style={{
                  width: '30px',
                  height: '8px',
                  borderRadius: '2px',
                }}
              />
            ))}
          </div>

          {/* X-axis title */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              marginTop: '8px',
            }}
          >
            <div
              className={`animate-pulse rounded ${
                darkMode ? 'bg-gray-600' : 'bg-gray-300'
              }`}
              style={{
                width: '50px',
                height: '8px',
              }}
            />
          </div>

          {/* Legend - bottom right */}
          <div
            style={{
              position: 'absolute',
              bottom: '8px',
              right: '0px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <div
              className={`animate-pulse ${
                darkMode ? 'bg-gray-600' : 'bg-gray-300'
              }`}
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '1px',
              }}
            />
            <div
              className={`animate-pulse rounded ${
                darkMode ? 'bg-gray-600' : 'bg-gray-300'
              }`}
              style={{
                width: '70px',
                height: '10px',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
