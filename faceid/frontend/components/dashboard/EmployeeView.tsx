import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { Edit2, Trash2, Plus, Search, Upload, Bell, HelpCircle, Mail, Phone, UserPlus } from 'lucide-react';

interface EmployeeViewProps {
  users: any[];
  userRole: string;
  onAddUser: () => void;
  onEditUser: (user: any) => void;
  onDeleteUser: (user: any) => void;
  currentUser: any;
  onImportCSV?: (file: File) => void;
}

export default function EmployeeView({
  users, userRole, onAddUser, onEditUser, onDeleteUser, currentUser, onImportCSV,
}: EmployeeViewProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [activeDept, setActiveDept] = useState<string>('all');

  const departments = useMemo(() => {
    const set = new Set<string>();
    users.forEach((u) => u.department_name && set.add(u.department_name));
    return Array.from(set);
  }, [users]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (activeDept !== 'all' && u.department_name !== activeDept) return false;
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        u.full_name?.toLowerCase().includes(q) ||
        u.phone_number?.includes(search) ||
        u.position_name?.toLowerCase().includes(q) ||
        u.department_name?.toLowerCase().includes(q)
      );
    });
  }, [users, search, activeDept]);

  const activeCount = users.filter((u) => u.is_on_shift).length;
  const offlineCount = users.length - activeCount;

  return (
    <div className="space-y-4 animate-in fade-in duration-500">
      {/* Top header */}
      <div className="flex items-center gap-3 flex-wrap">
        <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          {userRole === 'super_admin' ? t('users.title_admins') : t('users.title_employees', { defaultValue: 'Employee Directory' })}
        </h2>
        <div className="relative flex-1 max-w-md ml-auto">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder={t('common.search_employees', { defaultValue: 'Search by name, role or department...' })}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <button className="h-10 w-10 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
          <Bell className="h-4 w-4" />
        </button>
        <button className="h-10 w-10 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
          <HelpCircle className="h-4 w-4" />
        </button>
        {userRole !== 'worker' && onImportCSV && (
          <label className="inline-flex items-center gap-2 h-10 px-4 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            <Upload className="h-4 w-4" />
            {t('users.import_csv')}
            <input
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) onImportCSV(e.target.files[0]);
                e.target.value = '';
              }}
            />
          </label>
        )}
        {userRole !== 'worker' && (
          <Button onClick={onAddUser} className="gap-2 rounded-full h-10 px-4">
            <Plus className="h-4 w-4" />
            {userRole === 'super_admin' ? t('users.add_admin') : t('users.add_employee', { defaultValue: 'Add Employee' })}
          </Button>
        )}
      </div>

      {/* Filter pills + status */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <Pill active={activeDept === 'all'} onClick={() => setActiveDept('all')}>
            {t('users.all_employees', { defaultValue: 'All Employees' })} ({users.length})
          </Pill>
          {departments.map((d) => (
            <Pill key={d} active={activeDept === d} onClick={() => setActiveDept(d)}>
              {d}
            </Pill>
          ))}
        </div>
        <div className="flex items-center gap-4 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> {activeCount} {t('users.active', { defaultValue: 'Active' })}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" /> {offlineCount} {t('users.offline', { defaultValue: 'Offline' })}
          </span>
        </div>
      </div>

      {/* Compact grid: more columns, smaller cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        {filteredUsers.map((user) => (
          <EmployeeCard
            key={user.id}
            user={user}
            canEdit={userRole !== 'worker' || user.id === currentUser?.id}
            canDelete={userRole !== 'worker'}
            onEdit={() => onEditUser(user)}
            onDelete={() => onDeleteUser(user)}
          />
        ))}

        {userRole !== 'worker' && (
          <button
            onClick={onAddUser}
            className="rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:bg-blue-50/40 dark:hover:bg-blue-900/10 transition-colors p-4 flex flex-col items-center justify-center text-center min-h-[160px]"
          >
            <div className="h-10 w-10 rounded-2xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center mb-2">
              <UserPlus className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <p className="text-xs font-bold text-slate-900 dark:text-white">
              {t('users.hire_new', { defaultValue: 'Hire New Employee' })}
            </p>
          </button>
        )}

        {filteredUsers.length === 0 && userRole === 'worker' && (
          <div className="col-span-full text-center text-slate-400 py-12">{t('common.no_data')}</div>
        )}
      </div>
    </div>
  );
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={
        'inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-bold transition-colors ' +
        (active
          ? 'bg-blue-600 text-white shadow-[0_8px_18px_-8px_rgba(37,99,235,0.55)]'
          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 ring-1 ring-slate-200 dark:ring-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800')
      }
    >
      {children}
    </button>
  );
}

function EmployeeCard({
  user, canEdit, canDelete, onEdit, onDelete,
}: {
  user: any;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const isActive = !!user.is_on_shift;
  const dept = user.department_name;

  return (
    <div className="group rounded-3xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 hover:ring-blue-300 dark:hover:ring-blue-700 hover:shadow-md transition-all p-4 flex flex-col">
      <Avatar userId={user.id} name={user.full_name} className="h-12 w-12" rounded="rounded-2xl" status={isActive ? 'active' : 'offline'} />

      <div className="mt-2.5">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate leading-tight">{user.full_name}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.position_name || '—'}</p>
      </div>

      {dept && (
        <span className="mt-2 inline-flex w-fit items-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold px-2 py-0.5">
          {dept}
        </span>
      )}

      <div className="mt-auto pt-3 flex items-center gap-1">
        <a
          href={`mailto:${user.email || ''}`}
          onClick={(e) => { if (!user.email) e.preventDefault(); }}
          title={t('common.email')}
          className="h-7 w-7 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 inline-flex items-center justify-center"
        >
          <Mail className="h-3.5 w-3.5" />
        </a>
        <a
          href={`tel:${user.phone_number}`}
          title={user.phone_number}
          className="h-7 w-7 rounded-lg bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 hover:bg-orange-100 inline-flex items-center justify-center"
        >
          <Phone className="h-3.5 w-3.5" />
        </a>
        {canEdit && (
          <button onClick={onEdit} title={t('common.edit')} className="h-7 w-7 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center ml-auto">
            <Edit2 className="h-3.5 w-3.5" />
          </button>
        )}
        {canDelete && (
          <button onClick={onDelete} title={t('common.delete')} className="h-7 w-7 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 inline-flex items-center justify-center">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
