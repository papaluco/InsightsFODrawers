// PROTOTYPE ONLY. Extra entries for production's side nav (hooks/useNavigationItems.ts appends these).
//
// Why: /insights renders production's own Layout + nav, which only lists production routes. The
// prototype's other pages live behind the prototype's SidebarMenu, so without this they would be
// unreachable from Insights. Keep this list in step with components/Common/SidebarMenu.tsx.
// Query Reports adds its entries here when its branch is merged (Queriosity, SC Reports, SC Admin),
// using the same switches SidebarMenu uses for them.
import type { ElementType } from 'react';
import { Activity, FileText, HeartPulse, Settings } from 'lucide-react';

export type PrototypeNavItem = { to: string; icon: ElementType; label: string };

const ITEMS: PrototypeNavItem[] = [
  { to: '/reports', icon: FileText, label: 'Reports' },
  { to: '/usage', icon: Activity, label: 'Usage' },
  { to: '/app-health', icon: HeartPulse, label: 'App Health' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export const usePrototypeNavItems = (): PrototypeNavItem[] => ITEMS;
