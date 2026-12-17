import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { Menu, X } from 'lucide-react';
import { Logo } from './Logo';
import Navigation from './Navigation';
import UserMenu from './UserMenu';
import ChatPanel from './ChatPanel';
import { storage } from '../lib/storage';
import { APP_NAMES } from '../constants';
import { useInsightsUserProfile } from '../hooks/useInsightsUserProfile';
export const VITE_SCHOOLCAFE_URL = import.meta.env.VITE_SCHOOLCAFE_URL || '';
export const VITE_PRIMEROEDGE_URL = import.meta.env.VITE_PRIMEROEDGE_URL || '';

interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
}

const MobileNav: React.FC<MobileNavProps> = ({ isOpen, onClose }) => {
  const darkMode = useStore((state) => state.darkMode);

  return (
    <div className={`lg:hidden fixed inset-0 z-40 ${isOpen ? '' : 'pointer-events-none'}`}>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-gray-600 transition-opacity duration-300 ease-in-out ${isOpen ? 'opacity-75' : 'opacity-0'
          }`}
        onClick={onClose}
      />

      {/* Slide-out menu */}
      <div className={`fixed inset-y-0 left-0 flex flex-col w-64 transform transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : '-translate-x-full'
        } ${darkMode ? 'bg-gray-800' : 'bg-white'}`}>
        <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200 dark:border-gray-700">
          <Logo className="h-12 -mt-0.5" />
          <button
            onClick={onClose}
            className={`p-2 rounded-md ${darkMode
              ? 'text-gray-400 hover:text-gray-300 hover:bg-gray-700'
              : 'text-gray-400 hover:text-gray-500 hover:bg-gray-100'
              }`}
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          <Navigation mobile onNavClick={onClose} />
        </div>
      </div>
    </div>
  );
};

export default function Layout() {
  const user = useStore((state) => state.user);
  const setUser = useStore((state) => state.setUser);
  const darkMode = useStore((state) => state.darkMode);
  const navigate = useNavigate();
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const { isNavCollapsed, setIsNavCollapsed } = useStore();
  const regionName = storage.get("regionName") as string | undefined;
  const isSchoolCafe = storage.get('isSchoolCafe') === APP_NAMES.SCHOOL_CAFE;
  // Roles gate the Settings nav item, so the profile has to be loaded on every
  // page — not just once the Insights dashboard has been opened.
  useInsightsUserProfile();

  return (
    <div className={`min-h-screen ${darkMode ? 'dark bg-gray-900' : 'bg-gray-50'}`}>
      <nav className={`${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} border-b fixed top-0 left-0 right-0 z-10 print:hidden`}>
        <div className="px-4">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center lg:space-x-4">
              <button
                onClick={() => setIsNavCollapsed(!isNavCollapsed)}
                className={`hidden lg:flex p-2 rounded-md ${darkMode
                  ? 'text-gray-400 hover:text-gray-300 hover:bg-gray-700'
                  : 'text-gray-400 hover:text-gray-500 hover:bg-gray-100'
                  }`}
              >
                <Menu className="w-6 h-6" />
              </button>
              <button
                onClick={() => setIsMobileNavOpen(true)}
                className={`p-2 rounded-md lg:hidden ${darkMode
                  ? 'text-gray-400 hover:text-gray-300 hover:bg-gray-700'
                  : 'text-gray-400 hover:text-gray-500 hover:bg-gray-100'
                  }`}
              >
                <Menu className="w-6 h-6" />
              </button>
              <Logo className={`h-12 -mt-0.5 ${darkMode ? 'text-white' : 'text-gray-900'}`} />
              <div className="flex items-center space-x-4">
                <span className={`ml-2 mb-[-7px] font-semibold text-lg text-left flex items-center ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                  {regionName ?? ""}
                </span>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <button hidden={!isSchoolCafe} onClick={() => window.open(VITE_SCHOOLCAFE_URL, '_self')}>
                <img width="20" height="20" src="https://login.schoolcafe.com/public/logo/SchoolCafe_Icon.svg" alt="SchoolCafé" title='SchoolCafé' />
              </button>
              <button hidden={isSchoolCafe} onClick={() => window.open(VITE_PRIMEROEDGE_URL + storage.get('token'), '_self')}>
                <img width="20" height="20" src="https://online.primeroedge.com/Images/Primero.ico" alt="PrimeroEdge" title='PrimeroEdge' />
              </button>

              <UserMenu user={user} setUser={setUser} navigate={navigate} />
            </div>
          </div>
        </div>
      </nav>

      <div className="flex h-[calc(100vh-1rem)] pt-16 print:block print:h-auto print:pt-0">
        <div className={`hidden lg:flex h-full transition-all duration-300 overflow-hidden print:hidden ${isNavCollapsed ? 'w-[60px]' : 'w-64'}`}>
          <div className="relative flex-1">
            <Navigation collapsed={isNavCollapsed} />
          </div>
        </div>
        {/* relative: sr-only helpers inside pages are position:absolute — with a
            static main they resolve against the document root, escape this
            scrollbox, and stretch the window into a phantom second scrollbar. */}
        <main className={`relative flex-1 overflow-auto p-8 print:overflow-visible print:p-0 ${darkMode ? 'bg-gray-900' : 'bg-gray-50'}`}>
          <Outlet />
        </main>
      </div>

      <div className="print:hidden">
        <MobileNav
          isOpen={isMobileNavOpen}
          onClose={() => setIsMobileNavOpen(false)}
        />
      </div>

      <div className="print:hidden">
        <ChatPanel
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
        />
      </div>
    </div>
  );
}