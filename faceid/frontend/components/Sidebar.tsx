import React from 'react';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  Building2,
  MapPin,
  Clock,
  Settings,
  LogOut,
  User,
  Menu,
  X,
  FileText,
  CalendarHeart,
  Briefcase,
  Layers,
  Ban,
  Wallet,
  Activity,
  HelpCircle,
  Camera,
  Stethoscope,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: any) => void;
  userRole: string;
  onLogout: () => void;
  isOpen: boolean;
  onToggle: () => void;
}

import { useTranslation } from 'react-i18next';

type MenuItem = { id: string; label: string; icon: any };
type MenuSection = { title?: string; items: MenuItem[] };

export default function Sidebar({ activeTab, setActiveTab, userRole, onLogout, isOpen, onToggle }: SidebarProps) {
  const { t } = useTranslation();

  let sections: MenuSection[] = [];

  if (userRole === 'worker') {
    sections = [
      { items: [
        { id: 'profile', label: t('sidebar.profile'), icon: User },
        { id: 'attendance', label: t('sidebar.attendance'), icon: CalendarCheck },
        { id: 'my_salary', label: t('sidebar.my_salary'), icon: Wallet },
        { id: 'my_fines', label: t('sidebar.my_fines'), icon: Ban },
        { id: 'my_requests', label: t('sidebar.my_requests'), icon: FileText },
      ]}
    ];
  } else if (userRole === 'super_admin') {
    sections = [
      { items: [
        { id: 'stats', label: t('sidebar.dashboard'), icon: LayoutDashboard },
        { id: 'companies', label: t('sidebar.companies'), icon: Building2 },
        { id: 'users', label: t('sidebar.admins'), icon: Users },
      ]}
    ];
  } else if (userRole === 'company_admin') {
    sections = [
      { items: [
        { id: 'stats', label: t('sidebar.dashboard'), icon: LayoutDashboard },
        { id: 'users', label: t('sidebar.users'), icon: Users },
        { id: 'attendance', label: t('sidebar.attendance'), icon: CalendarCheck },
        { id: 'offices', label: t('sidebar.branches'), icon: Building2 },
      ]},
      { title: t('sidebar.group_hr'), items: [
        { id: 'departments', label: t('sidebar.departments'), icon: Layers },
        { id: 'positions', label: t('sidebar.positions'), icon: Briefcase },
        { id: 'schedules', label: t('sidebar.schedules'), icon: Clock },
        { id: 'live_map', label: t('sidebar.live_map', { defaultValue: 'Jonli xarita' }), icon: MapPin },
      ]},
      { title: t('sidebar.group_payroll'), items: [
        { id: 'payments', label: t('sidebar.payments'), icon: Wallet },
        { id: 'fines', label: t('sidebar.fines'), icon: Ban },
      ]},
      { title: t('sidebar.group_operations'), items: [
        { id: 'activity', label: t('sidebar.activity'), icon: Activity },
        { id: 'diagnostics', label: t('sidebar.diagnostics', { defaultValue: 'Diagnostika' }), icon: Stethoscope },
        { id: 'holidays', label: t('sidebar.holidays'), icon: CalendarHeart },
        { id: 'reports', label: t('sidebar.reports'), icon: FileText },
      ]},
    ];
  }

  // Bottom section: Settings and Support (admins), Logout (all)
  const showSettings = userRole !== 'worker';

  const handleTabClick = (tabId: string) => {
    setActiveTab(tabId);
    if (window.innerWidth < 1024) onToggle();
  };

  return (
    <>
      {/* Mobile hamburger button */}
      <button
        onClick={onToggle}
        className="fixed top-4 left-4 z-50 lg:hidden p-2 rounded-lg bg-white dark:bg-slate-900 shadow-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
      >
        {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {/* Mobile overlay */}
      {isOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={onToggle} />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-300',
          'lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-5">
          <h1 className="text-2xl font-extrabold leading-tight text-blue-600 dark:text-blue-400 tracking-tight">
            Attendance
            <br />
            Pro
          </h1>
          <p className="mt-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">{t('sidebar.management_system')}</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 pb-2">
          {sections.map((section, sIdx) => (
            <div key={sIdx} className={sIdx > 0 ? 'mt-5' : ''}>
              {section.title && (
                <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {section.title}
                </p>
              )}
              <div className="flex flex-col gap-1">
                {section.items.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleTabClick(item.id)}
                      className={cn(
                        'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-all',
                        active
                          ? 'bg-blue-600 text-white shadow-[0_8px_20px_-8px_rgba(37,99,235,0.55)]'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                      )}
                    >
                      <item.icon className={cn('h-[18px] w-[18px]', active ? 'text-white' : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200')} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Check-in CTA */}
        {userRole === 'worker' && (
          <div className="px-3 pb-3">
            <button
              onClick={() => handleTabClick('attendance')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold py-3 shadow-[0_10px_22px_-10px_rgba(37,99,235,0.6)] transition-colors"
            >
              <Camera className="h-4 w-4" />
              {t('sidebar.check_in', { defaultValue: 'Check In' })}
            </button>
          </div>
        )}

        {/* Bottom section */}
        <div className="border-t border-slate-100 dark:border-slate-800 p-3 flex flex-col gap-1">
          {showSettings && (
            <button
              onClick={() => handleTabClick('settings')}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-all',
                activeTab === 'settings'
                  ? 'bg-blue-600 text-white shadow-[0_8px_20px_-8px_rgba(37,99,235,0.55)]'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              <Settings className="h-[18px] w-[18px]" />
              {t('sidebar.settings')}
            </button>
          )}
          <button
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-all"
            onClick={() => handleTabClick('help')}
          >
            <HelpCircle className="h-[18px] w-[18px]" />
            {t('sidebar.support', { defaultValue: 'Support' })}
          </button>
          <button
            onClick={onLogout}
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"
          >
            <LogOut className="h-[18px] w-[18px]" />
            {t('sidebar.logout')}
          </button>
        </div>
      </aside>
    </>
  );
}
