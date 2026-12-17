// SchoolCafé frame (PO answer 1): purple header with Quick Search, icon rail, module menu, content area.
// Matches docs/query-reports/reference/sc-custom-reports-list.png. Used by every /sc/* route, outside the Insights
// layout. Query Reports is the 4th item in the Reports module menu (decision 72); the other three report types are
// placeholders here (they exist in the real SchoolCafé).

import { useEffect } from 'react';
import { ToastProvider } from '../../../components/Common/prototype/Toast';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ClipboardList,
  DollarSign,
  FileText,
  HelpCircle,
  LayoutGrid,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Truck,
  Users,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import { canOpenAdminTab, canOpenScAdmin, currentUser } from '../access/access';
import { DEMO_DISTRICTS } from '../access/personas';
import { PrototypeBar } from '../components/PrototypeBar';
import { useViewer } from '../store/prototypeStore';
import { ADMIN_TABS, QR_ROUTES } from '../routes';

interface MenuItem {
  label: string;
  to?: string;
  disabledReason?: string;
}

const REPORTS_MENU: MenuItem[] = [
  { label: 'Custom Reports', disabledReason: 'Existing SchoolCafé page (not part of this prototype)' },
  { label: 'Managed View Reports', disabledReason: 'Existing SchoolCafé page (not part of this prototype)' },
  { label: 'Power BI Reports', disabledReason: 'Existing SchoolCafé page (not part of this prototype)' },
  { label: 'Query Reports', to: QR_ROUTES.scQueryReports },
];


/** The rail mirrors SchoolCafé's module icons; only Reports and SC Admin go anywhere in the prototype. */
const RAIL: Array<{ icon: LucideIcon; label: string; module?: 'reports' | 'admin' }> = [
  { icon: LayoutGrid, label: 'Dashboard' },
  { icon: Users, label: 'Account Management' },
  { icon: ClipboardList, label: 'Eligibility' },
  { icon: Utensils, label: 'Menu Planning' },
  { icon: Truck, label: 'Inventory' },
  { icon: BookOpen, label: 'Production' },
  { icon: DollarSign, label: 'Financials' },
  { icon: BarChart3, label: 'Accountability' },
  { icon: FileText, label: 'Reports', module: 'reports' },
  { icon: ShieldCheck, label: 'SC Admin', module: 'admin' },
  { icon: Settings, label: 'System' },
];

function initials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function ScFrame() {
  return (
    <ToastProvider>
      <ScFrameInner />
    </ToastProvider>
  );
}

function ScFrameInner() {
  const viewer = useViewer();
  const { pathname } = useLocation();
  const module: 'reports' | 'admin' = pathname.startsWith(QR_ROUTES.scAdmin) ? 'admin' : 'reports';
  const district = DEMO_DISTRICTS.find((d) => d.regionId === viewer.regionId);
  const user = currentUser(viewer);
  const showAdmin = canOpenScAdmin(viewer);

  useEffect(() => {
    document.title = 'SchoolCafé – Query Reports (prototype)';
  }, []);

  return (
    <div className="flex h-screen flex-col bg-[#F6F5FB] font-sans text-gray-900">
      {/* Header */}
      <header className="flex h-[60px] shrink-0 items-center gap-6 bg-primary px-5 text-white">
        <Link to={QR_ROUTES.scQueryReports} className="flex w-[255px] items-center gap-2" aria-label="SchoolCafé home">
          <span className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-white text-lg font-black leading-none">S</span>
          <span className="text-[26px] font-bold tracking-tight">SchoolCafé</span>
        </Link>
        <div className="flex h-[38px] w-[300px] items-center gap-2 rounded border border-white/30 bg-white/10 px-3 text-white/80">
          <Search size={18} aria-hidden />
          <span className="flex-1 text-[15px]">Quick Search</span>
          <ChevronDown size={16} aria-hidden />
        </div>
        <div className="ml-auto flex items-center gap-6">
          <span className="relative" aria-label="Notifications (10)">
            <Bell size={20} aria-hidden />
            <span className="absolute -right-2.5 -top-2 rounded-full bg-gray-900 px-1.5 text-[10px] font-bold">10</span>
          </span>
          <Star size={20} fill="currentColor" aria-label="Favorites" />
          <HelpCircle size={20} aria-label="Help" />
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[13px] font-bold text-primary"
            title={user?.name}
            aria-label={`Signed in as ${user?.name ?? ''}`}
          >
            {initials(user?.name ?? '?')}
          </span>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Icon rail */}
        <nav aria-label="Modules" className="flex w-[60px] shrink-0 flex-col items-center gap-1 border-r border-gray-200 bg-white py-3">
          <span className="mb-2 text-[26px] font-black text-gray-900" aria-hidden>
            {district?.name[0] ?? 'S'}
          </span>
          {RAIL.filter((r) => r.module !== 'admin' || showAdmin).map((r) => {
            const active = r.module === module;
            const target = r.module === 'reports' ? QR_ROUTES.scQueryReports : r.module === 'admin' ? QR_ROUTES.scAdmin : undefined;
            const cls = `flex h-10 w-10 items-center justify-center rounded-md transition-colors ${
              active ? 'bg-primary text-white' : target ? 'text-primary hover:bg-primary/10' : 'text-primary/70'
            }`;
            return target ? (
              <Link key={r.label} to={target} className={cls} title={r.label} aria-label={r.label} aria-current={active ? 'page' : undefined}>
                <r.icon size={20} />
              </Link>
            ) : (
              <span key={r.label} className={cls} title={`${r.label} (not part of this prototype)`} aria-hidden>
                <r.icon size={20} />
              </span>
            );
          })}
        </nav>

        {/* Module menu */}
        <aside className="relative flex w-[236px] shrink-0 flex-col border-r-4 border-primary/10 bg-white">
          <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
            <span className="text-[14px] font-bold uppercase leading-tight text-gray-900">{district?.name ?? ''}</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white" aria-hidden>
              <ChevronLeft size={16} />
            </span>
          </div>
          <div className="border-b border-gray-200 px-5 py-4 text-[16px] text-primary">{module === 'admin' ? 'SC Admin' : 'Reports'}</div>
          <nav aria-label={module === 'admin' ? 'SC Admin' : 'Reports'} className="flex-1 py-2">
            {module === 'reports' &&
              REPORTS_MENU.map((m) =>
                m.to ? (
                  <NavLink
                    key={m.label}
                    to={m.to}
                    className={({ isActive }) =>
                      `block px-6 py-3 text-[14px] font-medium ${isActive ? 'font-semibold text-primary' : 'text-gray-800 hover:text-primary'}`
                    }
                  >
                    {m.label}
                  </NavLink>
                ) : (
                  <span key={m.label} className="block cursor-not-allowed px-6 py-3 text-[14px] font-medium text-gray-800" title={m.disabledReason}>
                    {m.label}
                  </span>
                ),
              )}
            {module === 'admin' &&
              ADMIN_TABS.filter((t) => canOpenAdminTab(viewer, t.id)).map((t) => (
                <NavLink
                  key={t.id}
                  to={`${QR_ROUTES.scAdmin}/${t.id}`}
                  className={({ isActive }) =>
                    `block px-6 py-3 text-[14px] font-medium ${isActive ? 'font-semibold text-primary' : 'text-gray-800 hover:text-primary'}`
                  }
                >
                  {t.label}
                </NavLink>
              ))}
          </nav>
          <Link to="/insights" className="flex items-center gap-2 border-t border-gray-200 px-5 py-3 text-[13px] font-semibold text-gray-600 hover:text-primary">
            <ArrowLeft size={14} aria-hidden /> Back to Workspace
          </Link>
        </aside>

        {/* Content */}
        <main className="min-w-0 flex-1 overflow-y-auto px-6 py-4">
          <PrototypeBar />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
