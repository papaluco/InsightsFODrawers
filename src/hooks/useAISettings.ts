import { useState, useEffect } from 'react';
import { AISettings } from '../types';
import { getAISettings } from '../lib/api';

let aiSettingsPromise: Promise<AISettings | undefined> | null = null;
let cachedAISettings: AISettings | undefined = undefined;

export const useAISettings = (regionId: number, isSchoolCafe: boolean) => {
  const [aiSettings, setAISettings] = useState<AISettings | undefined>(cachedAISettings);
  useEffect(() => {
    if (!isSchoolCafe) return;
    if (cachedAISettings) return setAISettings(cachedAISettings);

    if (!aiSettingsPromise) {
      aiSettingsPromise = getAISettings(regionId).then((data) => {
        cachedAISettings = data;
        return data;
      }).finally(() => {
        aiSettingsPromise = null;
      });
    }
    

    aiSettingsPromise.then((data) => setAISettings(data));
  }, [regionId, isSchoolCafe]);


  return aiSettings;
};