// PROTOTYPE ONLY. Extra entries for production's side nav (hooks/useNavigationItems.ts appends these).
//
// Why: /insights renders production's own Layout + nav, which only lists production routes. The
// prototype's other pages live behind the prototype's SidebarMenu, so without this they would be
// unreachable from Insights. Keep this list in step with components/Common/SidebarMenu.tsx.
import { useEffect, type ElementType } from 'react';
import { Activity, FileSearch, FileText, HeartPulse, Settings, ShieldCheck, Telescope } from 'lucide-react';
import { canOpenScAdmin } from '../features/queryReports/access/access';
import { usePrototypeStore, useQueriositySettings, useViewer } from '../features/queryReports/store/prototypeStore';

export type PrototypeNavItem = { to: string; icon: ElementType; label: string };

export const usePrototypeNavItems = (): PrototypeNavItem[] => {
  // Query Reports (plan 2.1): Queriosity follows the district's Show Queriosity switch (decision 97);
  // SC Admin is for CyberSoft roles only (PO answer 5). Same switches as SidebarMenu.
  const viewer = useViewer();
  const queriosity = useQueriositySettings();
  const queriosityLoaded = usePrototypeStore((s) => s.queriosity !== null);
  const loadQueriosity = usePrototypeStore((s) => s.loadQueriosity);
  useEffect(() => {
    if (!queriosityLoaded) void loadQueriosity();
  }, [queriosityLoaded, loadQueriosity]);

  return [
    ...(queriosity.show_queriosity ? [{ to: '/queriosity', icon: Telescope, label: 'Queriosity' }] : []),
    { to: '/reports', icon: FileText, label: 'Reports' },
    { to: '/sc/reports/query-reports', icon: FileSearch, label: 'SC Reports' },
    ...(canOpenScAdmin(viewer) ? [{ to: '/sc/admin', icon: ShieldCheck, label: 'SC Admin' }] : []),
    { to: '/usage', icon: Activity, label: 'Usage' },
    { to: '/app-health', icon: HeartPulse, label: 'App Health' },
    { to: '/settings', icon: Settings, label: 'Settings' },
  ];
};
