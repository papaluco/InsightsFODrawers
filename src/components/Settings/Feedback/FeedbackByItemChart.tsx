import React, { useMemo } from 'react';
import { FeedbackRecord } from '../../../types/feedbackTypes';
import FeedbackPieChart, { PieDataItem } from './FeedbackPieChart';
import { classifyFeedback, getItemFullLabel } from '../../../services/feedbackCatalog';

interface Props {
  data: FeedbackRecord[];
  /** Called with the clicked item's key */
  onSegmentClick?: (itemKey: string) => void;
  /** Prefix labels with the area ("KPI Detail · MPLH") when items from several areas are mixed */
  showAreaInLabel?: boolean;
}

const FeedbackByItemChart: React.FC<Props> = ({ data, onSegmentClick, showAreaInLabel = true }) => {
  const chartData = useMemo<(PieDataItem & { _key?: string })[]>(() => {
    const map = new Map<string, { name: string; helpful: number; notHelpful: number }>();
    data.forEach(r => {
      const { item } = classifyFeedback(r);
      const name = showAreaInLabel ? getItemFullLabel(item) : item.label;
      const cur = map.get(item.key) ?? { name, helpful: 0, notHelpful: 0 };
      if (r.feedbackValue === 'thumbs_up') cur.helpful++;
      else cur.notHelpful++;
      map.set(item.key, cur);
    });
    const sorted: (PieDataItem & { _key?: string })[] = [...map.entries()]
      .map(([key, counts]) => ({
        name: counts.name,
        value: counts.helpful + counts.notHelpful,
        helpful: counts.helpful,
        notHelpful: counts.notHelpful,
        _key: key,
      }))
      .sort((a, b) => b.value - a.value);

    const top5 = sorted.slice(0, 5);
    const rest = sorted.slice(5);
    if (rest.length > 0) {
      top5.push({
        name: 'Other',
        value: rest.reduce((s, r) => s + r.value, 0),
        helpful: rest.reduce((s, r) => s + r.helpful, 0),
        notHelpful: rest.reduce((s, r) => s + r.notHelpful, 0),
        // The donut shows one "Other" slice; the legend's "Show more" lists these individually
        children: rest,
      });
    }
    return top5;
  }, [data, showAreaInLabel]);

  const handleClick = onSegmentClick
    ? (name: string) => {
        const entry = chartData.flatMap(d => [d, ...((d.children ?? []) as typeof chartData)]).find(d => d.name === name);
        if (entry?._key) onSegmentClick(entry._key);
      }
    : undefined;

  return (
    <FeedbackPieChart
      data={chartData}
      title="Feedback by Item"
      onSegmentClick={handleClick}
    />
  );
};

export default FeedbackByItemChart;
