// Icons and colors for how a running goal is doing (Phase 10 review), shared by the Summary card, card labels and the
// drawer header. Good and bad use the insights* tokens only; "Not measured yet" is neutral gray.
import { AlertTriangle, CheckCircle2, Clock, XCircle, type LucideIcon } from 'lucide-react';
import type { GoalHealth } from '../types';

export const HEALTH_STYLE: Record<GoalHealth, { icon: LucideIcon; text: string; border: string }> = {
  meeting: { icon: CheckCircle2, text: 'text-insightsFavorable', border: 'border-insightsFavorable' },
  notMeeting: { icon: AlertTriangle, text: 'text-insightsUnfavorable', border: 'border-insightsUnfavorable' },
  cannotSucceed: { icon: XCircle, text: 'text-insightsUnfavorable', border: 'border-insightsUnfavorable' },
  notMeasured: { icon: Clock, text: 'text-gray-500', border: 'border-gray-300' },
};
