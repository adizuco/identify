import React, { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/Button';
import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  AlertTriangle,
  Search,
  Filter,
  Camera,
  Smartphone,
  CheckCircle2,
  MoreVertical,
  Users,
  CalendarCheck2,
  List,
  CalendarDays,
} from 'lucide-react';
import AttendanceCalendar from './AttendanceCalendar';

interface Props {
  companyId: number;
}

interface ActivityEvent {
  id: string;
  user_id: number;
  user_name: string;
  branch?: string;
  action: string;
  details: string;
  created_at: string;
  type: 'in' | 'out' | 'fine' | 'log';
  method?: string;
  status?: 'on_time' | 'late' | 'unverified';
}

export default function ActivityView({ companyId }: Props) {
  const { t } = useTranslation();
  const [items, setItems] = useState<ActivityEvent[]>([]);
  const [users, setUsers] = useState<{ id: number; full_name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [filterBranch, setFilterBranch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'' | 'on_time' | 'late' | 'unverified'>('');
  const [view, setView] = useState<'list' | 'calendar'>('list');

  // Debounced refetch: coalesces realtime bursts into a single fetch.
  const fetchDataRef = useRef<() => void>(() => {});
  useEffect(() => { fetchDataRef.current = fetchData; });
  const refetchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleRefetch = useCallback(() => {
    if (refetchTimer.current) clearTimeout(refetchTimer.current);
    refetchTimer.current = setTimeout(() => fetchDataRef.current(), 800);
  }, []);

  useEffect(() => { fetchData(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  useEffect(() => {
    // Scope to this company so other tenants' activity doesn't refetch.
    const f = `company_id=eq.${companyId}`;
    const channel = supabase
      .channel('activity-' + companyId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'entries', filter: f }, () => scheduleRefetch())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fine_charges', filter: f }, () => scheduleRefetch())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [companyId, scheduleRefetch]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data: usersData } = await supabase
        .from('users')
        .select('id, full_name, position_name:positions(name), department_name:departments(name)')
        .eq('company_id', companyId);
      const allUsers = usersData || [];
      setUsers(allUsers.map((u: any) => ({ id: u.id, full_name: u.full_name })));
      const userMap: Record<number, any> = {};
      allUsers.forEach((u: any) => { userMap[u.id] = u; });

      const { data: entries } = await supabase
        .from('entries').select('*')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false })
        .limit(150);

      const combined: ActivityEvent[] = [];
      (entries || []).forEach((e: any) => {
        combined.push({
          id: 'e-' + e.id,
          user_id: e.user_id,
          user_name: userMap[e.user_id]?.full_name || '#' + e.user_id,
          branch: e.branch_name || 'HQ',
          action: e.type === 'in' ? t('attendance.table.in') : t('attendance.table.out'),
          details: '',
          created_at: e.created_at || e.time,
          type: e.type,
          method: e.method || 'Face ID',
          status: e.is_late ? 'late' : (e.method ? 'on_time' : 'unverified'),
        });
      });

      combined.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      setItems(combined.slice(0, 200));
    } finally {
      setLoading(false);
    }
  };

  const filtered = useMemo(() => {
    return items.filter((i) => {
      if (filterBranch && i.branch !== filterBranch) return false;
      if (filterStatus && i.status !== filterStatus) return false;
      if (search) {
        const q = search.toLowerCase();
        if (!i.user_name.toLowerCase().includes(q) && !i.action.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [items, filterBranch, filterStatus, search]);

  const today = new Date();
  const todayKey = today.toDateString();
  const presentToday = new Set(items.filter((e) => new Date(e.created_at).toDateString() === todayKey && e.type === 'in').map((e) => e.user_id)).size;

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t('activity.title', { defaultValue: 'Attendance Records' })}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Real-time check-ins monitoring for {today.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* View toggle */}
          <div className="inline-flex p-1 rounded-xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800">
            <button
              onClick={() => setView('list')}
              className={'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-bold transition-colors ' + (view === 'list' ? 'bg-blue-600 text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white')}
            >
              <List className="h-3.5 w-3.5" /> {t('activity.view_list', { defaultValue: 'List' })}
            </button>
            <button
              onClick={() => setView('calendar')}
              className={'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-bold transition-colors ' + (view === 'calendar' ? 'bg-blue-600 text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white')}
            >
              <CalendarDays className="h-3.5 w-3.5" /> {t('activity.view_calendar', { defaultValue: 'Calendar' })}
            </button>
          </div>
          <Stat icon={<CalendarCheck2 className="h-4 w-4 text-emerald-600" />} bg="bg-emerald-50" label={t('activity.present')} value={`${presentToday} / ${users.length}`} />
          <Stat icon={<Users className="h-4 w-4 text-amber-600" />} bg="bg-amber-50" label={t('activity.late_today')} value={String(items.filter((i) => i.status === 'late').length)} />
        </div>
      </div>

      {view === 'calendar' && <AttendanceCalendar companyId={companyId} />}

      {view === 'list' && (
      <>
      {/* (list view) */}

      {/* Filters row */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 shadow-sm p-3 flex items-center gap-3 flex-wrap">
        <button className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-slate-100 text-slate-700 dark:text-slate-200 text-xs font-bold">
          <Filter className="h-3.5 w-3.5" /> {t('common.filters', { defaultValue: 'Filters' })}
        </button>
        <select
          value={filterBranch}
          onChange={(e) => setFilterBranch(e.target.value)}
          className="h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="">{t('activity.all_offices')}</option>
          <option value="HQ">HQ</option>
          <option value="North Point">North Point</option>
          <option value="East Side">East Side</option>
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as any)}
          className="h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="">{t('activity.all_status')}</option>
          <option value="on_time">{t('activity.on_time')}</option>
          <option value="late">{t('activity.late')}</option>
          <option value="unverified">{t('activity.unverified')}</option>
        </select>
        <div className="relative flex-1 min-w-[180px] max-w-xs ml-auto">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder={t('common.search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <Button variant="outline" className="gap-2 h-9 px-3">
          {t('activity.manual_entry')}
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/80">
            <tr>
              <Th>{t('activity.col_employee')}</Th>
              <Th>{t('activity.col_office')}</Th>
              <Th>{t('activity.col_time_in')}</Th>
              <Th>{t('activity.col_method')}</Th>
              <Th>{t('activity.col_status')}</Th>
              <Th className="text-right pr-5">{t('activity.col_action')}</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.slice(0, 50).map((e) => (
              <tr key={e.id} className="hover:bg-slate-50/60">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={e.user_name} userId={e.user_id} />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white truncate">{e.user_name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">Senior Engineer</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3 text-slate-700 dark:text-slate-200 font-medium">{e.branch}</td>
                <td className="px-5 py-3">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {new Date(e.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {new Date(e.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </p>
                  </div>
                </td>
                <td className="px-5 py-3">
                  <MethodPill method={e.method || 'Face ID'} />
                </td>
                <td className="px-5 py-3">
                  <StatusPill status={e.status || 'on_time'} />
                </td>
                <td className="px-5 py-3 text-right pr-5">
                  <button className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-900 dark:text-white hover:bg-slate-100">
                    <MoreVertical className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center text-slate-400 py-10">{t('activity.table.empty')}</td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <span>{t('common.showing_results', { shown: Math.min(filtered.length, 50), total: filtered.length })}</span>
          <div className="flex items-center gap-1">
            <button className="h-7 w-7 rounded-md ring-1 ring-slate-200 dark:ring-slate-800 hover:bg-slate-50">‹</button>
            <button className="h-7 w-7 rounded-md bg-blue-600 text-white font-bold">1</button>
            <button className="h-7 w-7 rounded-md ring-1 ring-slate-200 dark:ring-slate-800 hover:bg-slate-50">2</button>
            <button className="h-7 w-7 rounded-md ring-1 ring-slate-200 dark:ring-slate-800 hover:bg-slate-50">3</button>
            <button className="h-7 w-7 rounded-md ring-1 ring-slate-200 dark:ring-slate-800 hover:bg-slate-50">›</button>
          </div>
        </div>
      </div>

      {/* Weekly insight card */}
      <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-blue-700 p-5 text-white grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <h3 className="text-base font-bold">{t('activity.insight_title')}</h3>
          <p className="mt-2 text-sm text-white/85 max-w-xl">
            {t('activity.insight_body')}
          </p>
          <div className="mt-4 flex items-center gap-2">
            <button className="h-9 px-4 rounded-lg bg-white text-blue-700 text-xs font-bold hover:bg-white/90">{t('activity.view_usage')}</button>
            <button className="h-9 px-4 rounded-lg bg-white/15 text-white text-xs font-bold hover:bg-white/25">{t('activity.reg_checkin')}</button>
          </div>
        </div>
        <div className="rounded-xl bg-white/10 backdrop-blur p-4 text-sm">
          <p className="font-bold text-white/90">{t('activity.pending_verifications')}</p>
          <ul className="mt-3 space-y-2 text-white/85">
            <li className="flex items-center justify-between"><span>{t('activity.manual_overrides')}</span><span className="font-bold">3</span></li>
            <li className="flex items-center justify-between"><span>{t('activity.identity_mismatches')}</span><span className="font-bold">1</span></li>
          </ul>
          <button className="mt-4 w-full h-9 rounded-lg bg-white text-blue-700 text-xs font-bold hover:bg-white/90">{t('activity.review_flags')}</button>
        </div>
      </div>
      </>
      )}
    </div>
  );
}

function Th({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <th className={'text-[10px] font-bold uppercase tracking-wider text-slate-400 px-5 py-3 text-left ' + className}>
      {children}
    </th>
  );
}

function Avatar({ name, userId }: { name: string; userId: number }) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';
  const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL || ''}/storage/v1/object/public/faces/${userId}.jpg`;
  return (
    <div className="relative h-9 w-9 rounded-full bg-blue-50 ring-2 ring-white flex-shrink-0 overflow-hidden flex items-center justify-center text-[11px] font-bold text-blue-700">
      <img src={url} alt={name} className="absolute inset-0 h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      <span>{initials}</span>
    </div>
  );
}

function MethodPill({ method }: { method: string }) {
  const isMobile = method.toLowerCase().includes('mobile') || method.toLowerCase().includes('app');
  const isManual = method.toLowerCase().includes('manual');
  if (isMobile) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
        <Smartphone className="h-3.5 w-3.5 text-emerald-600" /> Mobile App
      </span>
    );
  }
  if (isManual) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
        <CheckCircle2 className="h-3.5 w-3.5 text-amber-600" /> Manual
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
      <Camera className="h-3.5 w-3.5 text-blue-600" /> Face ID
    </span>
  );
}

function StatusPill({ status }: { status: 'on_time' | 'late' | 'unverified' }) {
  if (status === 'late') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold px-2.5 py-1 ring-1 ring-amber-200">
        Late
      </span>
    );
  }
  if (status === 'unverified') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 text-rose-700 text-[11px] font-bold px-2.5 py-1 ring-1 ring-rose-200">
        Unverified
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold px-2.5 py-1 ring-1 ring-emerald-200">
      On Time
    </span>
  );
}

function Stat({ icon, bg, label, value }: { icon: React.ReactNode; bg: string; label: string; value: string }) {
  return (
    <div className={'inline-flex items-center gap-2 rounded-xl ' + bg + ' px-3 py-2'}>
      {icon}
      <div className="leading-tight">
        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
        <p className="text-sm font-extrabold text-slate-900 dark:text-white">{value}</p>
      </div>
    </div>
  );
}
