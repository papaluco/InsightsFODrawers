import React from 'react';
import { TrendingUp, TrendingDown, LucideIcon } from 'lucide-react';
import { BENCHMARKS_STATUS } from '../../../constants';
import { TREND_INDICATOR_SIZES, TrendIndicatorSize } from '../../../types/preferences';
import { overrideColor } from '../../../lib/semanticColorResolver';

export interface ColorContext {
  favorable: string;
  unfavorable: string;
  neutral: string;
}

export interface PerformanceStrategyInput {
  status?: number;
  darkMode: boolean;
  colors?: ColorContext;
  trendSize?: TrendIndicatorSize;
}

export interface PerformanceStyle {
  borderColorClass: string;
  /** Inline top-border color; overrides borderColorClass when set */
  borderColor?: string;
  indicatorContent?: React.ReactNode;
}

export interface PerformanceStrategy {
  resolve: (input: PerformanceStrategyInput) => PerformanceStyle;
}

interface IndicatorStyle {
  icon: LucideIcon;
  color?: string;
  colorClass?: string;
  bgColorClass?: string;
  trendSize?: TrendIndicatorSize;
}

const buildIndicator = ({
  icon: Icon,
  color,
  colorClass,
  bgColorClass,
  trendSize = 'medium',
}: IndicatorStyle): React.ReactNode => {
  const textStyle = color ? { color } : undefined;
  const iconStyle = color ? { color, opacity: 1 } : undefined;
  const size = TREND_INDICATOR_SIZES[trendSize];

  return React.createElement(
    'div',
    {
      className: `flex items-center space-x-2 ${colorClass || ''}`,
      style: textStyle
    },
    React.createElement(
      'div',
      {
        className: `${size.padding} rounded-full ${bgColorClass || ''}`,
        style: color ? { backgroundColor: `${color}20` } : undefined
      },
      React.createElement(Icon, {
        className: size.icon,
        style: iconStyle
      })
    )
  );
};

export interface KpiColorSet {
  border: string;
  text: string;
  bg: string;
}

export interface KpiColorPalette {
  green: KpiColorSet;
  red: KpiColorSet;
  gray: KpiColorSet;
}

export const kpiColors = (darkMode: boolean): KpiColorPalette => ({
  green: {
    border: darkMode ? 'border-t-green-400' : 'border-t-green-500',
    text: darkMode ? 'text-green-400' : 'text-green-600',
    bg: darkMode ? 'bg-green-400/10' : 'bg-green-50',
  },
  red: {
    border: darkMode ? 'border-t-red-400' : 'border-t-red-500',
    text: darkMode ? 'text-red-400' : 'text-red-600',
    bg: darkMode ? 'bg-red-400/10' : 'bg-red-50',
  },
  gray: {
    border: darkMode ? 'border-t-gray-400' : 'border-t-gray-500',
    text: darkMode ? 'text-gray-400' : 'text-gray-500',
    bg: darkMode ? 'bg-gray-400/10' : 'bg-gray-50',
  },
});

export const defaultPerformanceStrategy: PerformanceStrategy = {
  resolve: ({ status, darkMode, colors: userColors, trendSize }) => {
    const themeColors = kpiColors(darkMode);
    // Default-scheme colors keep the theme classes (exact production appearance)
    const favorable = overrideColor(userColors?.favorable, 'favorable');
    const unfavorable = overrideColor(userColors?.unfavorable, 'unfavorable');
    const neutral = overrideColor(userColors?.neutral, 'neutral');

    const neutralStyle: PerformanceStyle = {
      borderColorClass: themeColors.gray.border,
      borderColor: neutral,
    };
    const favorableStyle: PerformanceStyle = {
      borderColorClass: themeColors.green.border,
      borderColor: favorable,
      indicatorContent: buildIndicator({
        icon: TrendingUp,
        color: favorable,
        colorClass: favorable ? '' : themeColors.green.text,
        bgColorClass: favorable ? '' : themeColors.green.bg,
        trendSize,
      }),
    };
    const unfavorableStyle: PerformanceStyle = {
      borderColorClass: themeColors.red.border,
      borderColor: unfavorable,
      indicatorContent: buildIndicator({
        icon: TrendingDown,
        color: unfavorable,
        colorClass: unfavorable ? '' : themeColors.red.text,
        bgColorClass: unfavorable ? '' : themeColors.red.bg,
        trendSize,
      }),
    };

    if (status === BENCHMARKS_STATUS.ACHIEVED) return favorableStyle;
    if (status === BENCHMARKS_STATUS.NOT_ACHIEVED) return unfavorableStyle;
    return neutralStyle;
  },
};

// For KPIs without a benchmark: always the user's Neutral color (gray class for the default scheme)
export const neutralPerformanceStrategy: PerformanceStrategy = {
  resolve: ({ darkMode, colors: userColors }) => ({
    borderColorClass: kpiColors(darkMode).gray.border,
    borderColor: overrideColor(userColors?.neutral, 'neutral'),
  }),
};

export const resolvePerformanceStrategy = (colors?: ColorContext): PerformanceStrategy => {
  return {
    resolve: (input: PerformanceStrategyInput) => defaultPerformanceStrategy.resolve({ ...input, colors })
  };
};
