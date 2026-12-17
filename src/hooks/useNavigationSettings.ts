import { APP_NAMES } from '../constants';
import { storage } from '../lib/storage';
import { useAISettings } from './useAISettings';

export const useNavigationSettings = () => {
  const regionId = Number(storage.get('regionId'));
  const isSchoolCafe = storage.get('isSchoolCafe') === APP_NAMES.SCHOOL_CAFE;
  const aiSettings = useAISettings(regionId, isSchoolCafe);

  const enableWorkspaceInsights = isSchoolCafe
    ? aiSettings?.enableWorkspaceInsights
    : (storage.get('enableWorkspaceInsights', { type: 'memory' }) ?? false);

  const digitizeAI = isSchoolCafe
    ? aiSettings?.digitizeAI
    : (storage.get('digitizeAI', { type: 'memory' }) ?? false);

  // SchoolCafé-only flag; null from the API is treated as false. PE is always false.
  const enableInsightsReports = isSchoolCafe
    ? (aiSettings?.enableInsightsReports ?? false)
    : false;

  return { regionId, isSchoolCafe, enableWorkspaceInsights, digitizeAI, enableInsightsReports };
};