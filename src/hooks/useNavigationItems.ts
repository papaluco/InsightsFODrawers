import { useMemo } from 'react';
import { ENVIRONMENT } from '../constants';
import { usePrototypeNavItems } from '../prototype/usePrototypeNavItems'; // prototype only

import {
  Home,
  BarChart2,
  Utensils,
  FileText,
  GraduationCap,
  Camera,
  Rocket,
  Bot,
  Settings,
} from 'lucide-react';

type NavItem = {
  to: string;
  icon: React.ElementType;
  label: string;
  badge?: string | number;
  badgeColor?: string;
};

const LOWER_ENVS = ['QA', 'Development'];

const LOWER_ENV_ITEMS: NavItem[] = [
  { to: '/', icon: Home, label: 'Workspace' },
  { to: '/insights', icon: BarChart2, label: 'Insights' },
  { to: '/menu-planner', icon: Utensils, label: 'Menu Analysis' },
  { to: '/reports', icon: FileText, label: 'Reports' },
  { to: '/learning', icon: GraduationCap, label: 'Learning' },
  { to: '/digitize', icon: Camera, label: 'Digitize' },
  { to: '/recipe-onboarding', icon: Rocket, label: 'Recipe Onboarding' },
  { to: '/chat', icon: Bot, label: 'AI Assistant' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

const PRODUCTION_ITEMS: NavItem[] = [
  { to: '/', icon: Home, label: 'Workspace' },
  { to: '/insights', icon: BarChart2, label: 'Insights' },
  { to: '/menu-planner', icon: Utensils, label: 'Menu Analysis' },
  { to: '/digitize', icon: Camera, label: 'Digitize' },
];

export const useNavigationItems = (
  enableWorkspaceInsights: boolean,
  digitizeAI: boolean,
  isSchoolCafe: boolean = true,
  enableInsightsReports: boolean = false,
  isCustomerorTechSupportRole: boolean = false,
  canViewMenuAnalysis: boolean = false,
) => {
  const prototypeItems = usePrototypeNavItems(); // prototype only: the prototype's own pages
  return useMemo(() => {
    const baseItems = LOWER_ENVS.includes(ENVIRONMENT)
      ? LOWER_ENV_ITEMS
      : PRODUCTION_ITEMS;

    const productionItems = baseItems.filter((item) => {
      if (!enableWorkspaceInsights && item.to === '/insights') return false;
      if (!digitizeAI && item.to === '/digitize') return false;
      // Reports Workspace is SchoolCafé-only and gated by the
      // enableInsightsReports flag from Region/AISettings (null/absent = off).
      // PrimeroEdge sessions never fetch AISettings, so the flag stays false.
      if ((!isSchoolCafe || !enableInsightsReports) && item.to === '/reports')
        return false;
      // Settings hub is support-only (Customer Support / Tech Support).
      if (!isCustomerorTechSupportRole && item.to === '/settings') return false;
      // Menu Analysis requires the "Menu Analysis" resource with View scope.
      if (!canViewMenuAnalysis && item.to === '/menu-planner') return false;
      return true;
    });
    return [...productionItems, ...prototypeItems.filter((p) => !productionItems.some((i) => i.to === p.to))];
  }, [
    prototypeItems,
    enableWorkspaceInsights,
    digitizeAI,
    isSchoolCafe,
    enableInsightsReports,
    isCustomerorTechSupportRole,
    canViewMenuAnalysis,
  ]);
};