import { SchoolieVersion } from '../types/SchoolieTypes';

export type { SchoolieVersion as mockSchoolieVersionData };

export const mockSchoolieVersions: SchoolieVersion[] = [
  {
    id: 'workspace-v1',
    name: 'Workspace',
    version: 1,
    promptText: `You are an AI Assistant... (original version)`,
    updatedBy: 'System',
    updatedAt: '2026-03-01'
  },
  {
    id: 'workspace-v2',
    name: 'Workspace',
    version: 2,
    promptText: `You are an AI Assistant... (added HTML formatting instructions)`,
    updatedBy: 'John Smith',
    updatedAt: '2026-03-10'
  },
  {
    id: 'workspace-v3',
    name: 'Workspace',
    version: 3,
    promptText: `You are an AI Assistant... (improved KPI explanation clarity)`,
    updatedBy: 'Jane Admin',
    updatedAt: '2026-03-18'
  },

  // INSIGHTS
  {
    id: 'insights-v1',
    name: 'Insights',
    version: 1,
    promptText: `Analyze MPLH and ENP... (original version)`,
    updatedBy: 'System',
    updatedAt: '2026-03-02'
  },
  {
    id: 'insights-v2',
    name: 'Insights',
    version: 2,
    promptText: `Analyze MPLH, ENP, and PNA... (expanded KPIs)`,
    updatedBy: 'Support Team',
    updatedAt: '2026-03-12'
  },

  // MPLH example
  {
    id: 'mplh-v1',
    name: 'MPLH',
    version: 1,
    promptText: `Analyze MPLH vs benchmark.`,
    updatedBy: 'System',
    updatedAt: '2026-03-05'
  },
  {
    id: 'mplh-v2',
    name: 'MPLH',
    version: 2,
    promptText: `Analyze MPLH vs benchmark and explain labor efficiency clearly.`,
    updatedBy: 'John Smith',
    updatedAt: '2026-03-20'
  },
  {
    id: 'trend_analysis-v1',
    name: 'Trend Analysis',
    version: 1,
    promptText: `Analyze trends in performance metrics over time...`,
    updatedBy: 'Jude Law',
    updatedAt: '2026-01-01'
  },
  {
    id: 'enp-v1',
    name: 'ENP',
    version: 1,
    promptText: `You are an AI Assistant to the K-12 School Nutrition Director. Analyze the following:
Estimated National Participation (ENP) is 62% and its benchmark is 65%.
Provide a concise HTML summary of national participation trends.`,
    updatedBy: 'Bere Smith',
    updatedAt: '2026-03-20'
  }
];