import React, { useMemo } from 'react';
import { FeedbackRecord } from '../../../types/feedbackTypes';
import FeedbackPieChart, { PieDataItem } from './FeedbackPieChart';
import { getAreaLabel } from './feedbackHelpers';
import { classifyFeedback } from '../../../services/feedbackCatalog';

interface Props {
  data: FeedbackRecord[];
  onSegmentClick?: (area: string) => void;
}

const FeedbackByAreaChart: React.FC<Props> = ({ data, onSegmentClick }) => {
  const chartData = useMemo<PieDataItem[]>(() => {
    const map = new Map<string, { helpful: number; notHelpful: number }>();
    data.forEach(r => {
      const key = classifyFeedback(r).area;
      const cur = map.get(key) ?? { helpful: 0, notHelpful: 0 };
      if (r.feedbackValue === 'thumbs_up') cur.helpful++;
      else cur.notHelpful++;
      map.set(key, cur);
    });
    return [...map.entries()].map(([key, counts]) => ({
      name: getAreaLabel(key),
      value: counts.helpful + counts.notHelpful,
      helpful: counts.helpful,
      notHelpful: counts.notHelpful,
      _key: key,
    })).sort((a, b) => b.value - a.value);
  }, [data]);

  const handleClick = onSegmentClick
    ? (displayName: string) => {
        const entry = (chartData as (PieDataItem & { _key: string })[]).find(d => d.name === displayName);
        if (entry) onSegmentClick(entry._key);
      }
    : undefined;

  return (
    <FeedbackPieChart
      data={chartData}
      title="Feedback by Area"
      onSegmentClick={handleClick}
    />
  );
};

export default FeedbackByAreaChart;
