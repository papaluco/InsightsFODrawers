import React from 'react';
import { NavLink } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { useNavigationSettings } from '../hooks/useNavigationSettings';
import { useNavigationItems } from '../hooks/useNavigationItems';
import { useInsightsUserProfile } from '../hooks/useInsightsUserProfile';
import { storage } from '../lib/storage';
import { APP_NAMES } from '../constants';
import { canViewMenuAnalysis } from '../lib/kpi/rbacVisibility';

interface NavigationProps {
  mobile?: boolean;
  onNavClick?: () => void;
  collapsed?: boolean;
}

const Navigation: React.FunctionComponent<NavigationProps> = ({ mobile, onNavClick, collapsed }: NavigationProps) => {
  const isSchoolCafe = storage.get('isSchoolCafe') === APP_NAMES.SCHOOL_CAFE;
  const darkMode = useStore((state) => state.darkMode);
  const { user: insightsUserProfile, isCustomerorTechSupportRole: isCustomerOrTechSupportRole } =
    useInsightsUserProfile();
  const hasMenuAnalysisView = canViewMenuAnalysis(insightsUserProfile?.RolesPermissions);

  const navItems = useNavigationItems(isSchoolCafe ? localStorage.getItem('enableWorkspaceInsights') == 'true' : true, isSchoolCafe ? localStorage.getItem('digitizeAI') == 'true' : false, isSchoolCafe, isSchoolCafe ? localStorage.getItem('enableInsightsReports') == 'true' : false, isCustomerOrTechSupportRole, hasMenuAnalysisView);
  useNavigationSettings();
  const containerClasses = `${!mobile ? 'border-r h-full w-full' : ''} ${
    darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
  }`;

  const navClasses = `${!mobile && !collapsed ? 'pt-8' : 'pt-4'}`;

  const getLinkClasses = (isActive: boolean) => {
    const baseClasses = 'group flex items-center px-2 py-2 text-sm font-medium rounded-md';
    const activeClasses = darkMode
      ? 'bg-gray-900 text-indigo-400'
      : 'bg-indigo-100 text-indigo-700';
    const inactiveClasses = darkMode
      ? 'text-gray-300 hover:bg-gray-700 hover:text-white'
      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900';
    const centerClasses = collapsed && !mobile ? 'justify-center' : '';

    return `${baseClasses} ${isActive ? activeClasses : inactiveClasses} ${centerClasses}`;
  };

  const getIconClasses = () => {
    const marginClasses = collapsed && !mobile ? 'mr-0' : 'mr-3';
    const colorClasses = darkMode
      ? 'text-gray-400 group-hover:text-gray-300'
      : 'text-gray-400 group-hover:text-gray-500';
    return `${marginClasses} h-5 w-5 ${colorClasses}`;
  };

  return (
    <div className={containerClasses}>
      <nav className={navClasses}>
        <div className="px-2 space-y-1">
          {navItems.map(({ to, icon: Icon, label, badge, badgeColor }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onNavClick}
              className={({ isActive }) => getLinkClasses(isActive)}
            >
              <div className={`flex items-center ${collapsed && !mobile ? 'justify-center' : 'flex-1'}`}>
                <Icon className={getIconClasses()} />
                {(!collapsed || mobile) && label}
              </div>
              {badge && (
                <span className={`${badgeColor} text-xs font-medium px-2 py-0.5 rounded-full`}>
                  {badge}
                </span>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
};

export default Navigation;