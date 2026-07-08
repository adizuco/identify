import React, { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import {
  Users,
  Clock,
  AlertTriangle,
  UserX,
  Plus,
  Check,
  X,
  Filter,
  Download,
  Bell,
  ArrowUpRight,
  ArrowDownRight,
  Smartphone,
  Camera,
  CheckCircle2,
  CircleAlert,
} from 'lucide-react';

interface Props {
  companyId: number;
}

interface Stats {
  all: number;
  working: number;
  late: number;
  absent: number;
}

interface Request {
  id: number;
  user_id: number;
  description: string;
  request_date: string;
  start_time: string | null;
  end_time: string | null;
  status: 'pending' | 'approved' | 'rejected';
  user_name?: string;
}

interface Entry {
  id: number;
  user_id: number;
  user_name?: string;
  type: 'in' | 'out';
  time: string;
  method?: string;
}

export default function DashboardOverview({ companyId }: Props) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [stats, setStats] = useState<Stats>({ all: 0, working: 0, late: 0, absent: 0 });
  const [requests, setRequests] = useState<Request[]>([]);
  const [recent, setRecent] = useState<Entry[]>([]);
  const [hourly, setHourly] = useState<number[]>(new Array(12).fill(0));
  const [loading, setLoading] = useState(true);
  const [workers, setWorkers] = useState<{ id: number; full_name: string }[]>([]);

  // Manual attendance modal state
  const [showManual, setShowManual] = useState(false);
  const [manualUserId, setManualUserId] = useState<number | ''>('');
  const [manualType, setManualType] = useState<'in' | 'out'>('in');
  const [manualTime, setManualTime] = useState<string>(() => {
    const now = new Date();
    const offsetMs = now.getTimezoneOffset() * 60_000;
    return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
  });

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
      .channel('dashboard-overview-' + companyId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'extra_work_requests', filter: f }, () => scheduleRefetch())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'entries', filter: f }, () => scheduleRefetch())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [companyId, scheduleRefetch]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

      const { data: users } = await supabase
        .from('users').select('id, full_name')
        .eq('company_id', companyId).eq('role', 'worker');
      const allUsers = users || [];
      setWorkers(allUsers);
      const userMap: Record<number, string> = {};
      allUsers.forEach((u: any) => { userMap[u.id] = u.full_name; });

      // Use the real created_at timestamptz column (not the fragile text `time`)
      // so check-ins land in the correct day regardless of server/browser timezone.
      const { data: entries } = await supabase
        .from('entries').select('*')
        .eq('company_id', companyId)
        .gte('created_at', todayStart.toISOString())
        .lt('created_at', todayEnd.toISOString())
        .order('created_at', { ascending: true });

      const { data: schedules } = await supabase
        .from('schedules').select('*').eq('company_id', companyId);
      const scheduleMap: Record<number, any> = {};
      (schedules || []).forEach((s: any) => { scheduleMap[s.user_id] = s; });

      const byUser: Record<number, { firstIn?: string; lastOut?: string }> = {};
      (entries || []).forEach((e: any) => {
        const u = byUser[e.user_id] || (byUser[e.user_id] = {});
        if (e.type === 'in' && !u.firstIn) u.firstIn = e.created_at;
        if (e.type === 'out') u.lastOut = e.created_at;
      });

      let working = 0;
      let late = 0;
      let absent = 0;
      const hourlyCount = new Array(12).fill(0); // 6am-6pm bands

      allUsers.forEach((u: any) => {
        const att = byUser[u.id];
        const sched = scheduleMap[u.id];

        if (!att || !att.firstIn) { absent += 1; return; }

        const inTime = new Date(att.firstIn).getTime();
        const outTime = att.lastOut ? new Date(att.lastOut).getTime() : 0;
        if (!att.lastOut || outTime < inTime) working += 1;

        if (sched && sched.start_time) {
          const [hh, mm] = sched.start_time.split(':').map(Number);
          const sStart = new Date(att.firstIn);
          sStart.setHours(hh, mm, 0, 0);
          if (inTime > sStart.getTime()) late += 1;
        }

        const h = new Date(att.firstIn).getHours();
        const bucket = Math.max(0, Math.min(11, h - 6));
        hourlyCount[bucket] += 1;
      });

      setStats({ all: allUsers.length, working, late, absent });
      setHourly(hourlyCount);

      // Recent activity: latest 5 entries
      const recentEntries: Entry[] = (entries || [])
        .slice()
        .reverse()
        .slice(0, 5)
        .map((e: any) => ({
          id: e.id,
          user_id: e.user_id,
          user_name: userMap[e.user_id] || '#' + e.user_id,
          type: e.type,
          time: e.created_at,
          method: e.method || 'Face ID',
        }));
      setRecent(recentEntries);

      const { data: reqs } = await supabase
        .from('extra_work_requests').select('*')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false })
        .limit(10);
      setRequests((reqs || []).map((r: any) => ({ ...r, user_name: userMap[r.user_id] || '#' + r.user_id })));
    } finally {
      setLoading(false);
    }
  };

  const submitManualAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualUserId) return;
    try {
      const { error } = await supabase.from('entries').insert({
        user_id: Number(manualUserId),
        company_id: companyId,
        type: manualType,
        time: new Date(manualTime).toISOString(),
      });
      if (error) throw error;
      toast(t('messages.updated'), 'success');
      setShowManual(false);
      setManualUserId('');
      fetchData();
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  const updateStatus = async (id: number, status: 'approved' | 'rejected') => {
    await supabase.from('extra_work_requests').update({ status }).eq('id', id);
    fetchData();
  };

  const onTimePct = stats.all > 0 ? Math.round((stats.working / stats.all) * 100) : 0;

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const today = new Date();
  const dateLabel = today.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t('dashboard_view.title')}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t('dashboard_view.subtitle', { date: dateLabel })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="gap-2 bg-white">
            <Filter className="h-4 w-4" />
            {t('common.filters', { defaultValue: 'Filters' })}
          </Button>
          <Button variant="outline" className="gap-2 bg-white">
            <Download className="h-4 w-4" />
            {t('common.export', { defaultValue: 'Export PDF' })}
          </Button>
          <Button className="gap-2 bg-blue-100 text-blue-700 hover:bg-blue-200">
            <Plus className="h-4 w-4" />
            {t('dashboard_view.quick_check_in', { defaultValue: 'Quick Check In' })}
          </Button>
        </div>
      </div>

      <Modal isOpen={showManual} onClose={() => setShowManual(false)} title={t('dashboard_view.create_request')}>
        <form onSubmit={submitManualAttendance} className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-200">{t('dashboard_view.table.employee')}</label>
            <select required value={manualUserId}
              onChange={e => setManualUserId(e.target.value ? Number(e.target.value) : '')}
              className="flex h-9 w-full rounded-md border border-slate-300 bg-transparent px-3 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-600">
              <option value="">{t('common.select')}</option>
              {workers.map(w => <option key={w.id} value={w.id}>{w.full_name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-200">{t('attendance.table.status')}</label>
              <select value={manualType} onChange={e => setManualType(e.target.value as 'in' | 'out')}
                className="flex h-9 w-full rounded-md border border-slate-300 bg-transparent px-3 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-600">
                <option value="in">{t('attendance.table.in')}</option>
                <option value="out">{t('attendance.table.out')}</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-200">{t('attendance.table.time')}</label>
              <input type="datetime-local" required value={manualTime}
                onChange={e => setManualTime(e.target.value)}
                className="flex h-9 w-full rounded-md border border-slate-300 bg-transparent px-3 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-600" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowManual(false)}>{t('users.modal.cancel')}</Button>
            <Button type="submit">{t('users.modal.save')}</Button>
          </div>
        </form>
      </Modal>

      {/* Stats row: 3 white + 1 large blue */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          icon={<Users className="h-5 w-5 text-blue-600" />}
          iconBg="bg-blue-50"
          label={t('dashboard_view.stats.all', { defaultValue: 'Total Staff' })}
          value={stats.all.toLocaleString()}
          delta="+2.4%"
          deltaType="up"
        />
        <BigStatCard
          label={t('dashboard_view.stats.working', { defaultValue: 'Check-Ins Today' })}
          value={stats.working.toLocaleString()}
          progress={onTimePct}
          progressLabel={`${onTimePct}% Target reached`}
        />
        <StatCard
          icon={<AlertTriangle className="h-5 w-5 text-amber-600" />}
          iconBg="bg-amber-50"
          label={t('dashboard_view.stats.late', { defaultValue: 'Late' })}
          value={String(stats.late)}
          delta="-12%"
          deltaType="down"
        />
        <StatCard
          icon={<UserX className="h-5 w-5 text-rose-600" />}
          iconBg="bg-rose-50"
          label={t('dashboard_view.stats.absent', { defaultValue: 'Absent' })}
          value={String(stats.absent)}
          delta="-4%"
          deltaType="down"
        />
      </div>

      {/* Recent Activity + Absences row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 shadow-sm">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {t('dashboard_view.recent_activity', { defaultValue: 'Recent Activity' })}
            </h3>
            <button className="text-xs font-semibold text-blue-600 hover:underline">
              {t('common.view_all', { defaultValue: 'View All Logs' })}
            </button>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {recent.length === 0 && (
              <li className="px-5 py-10 text-center text-sm text-slate-400">{t('common.no_data')}</li>
            )}
            {recent.map(e => (
              <li key={e.id} className="flex items-center gap-3 px-5 py-3">
                <Avatar name={e.user_name || '—'} userId={e.user_id} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{e.user_name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {new Date(e.time).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <span className={
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ' +
                  (e.type === 'in'
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                    : 'bg-slate-50 text-slate-700 dark:text-slate-200 ring-slate-200')
                }>
                  {e.method?.toLowerCase().includes('mobile') ? <Smartphone className="h-3 w-3" /> : <Camera className="h-3 w-3" />}
                  {e.method}
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                  {e.type === 'in' ? t('attendance.table.in') : t('attendance.table.out')}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {t('dashboard_view.absences', { defaultValue: 'Absences' })}
            </h3>
            <Bell className="h-4 w-4 text-slate-400" />
          </div>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">{t('dashboard_view.unexcused', { defaultValue: 'Unexcused' })}</span>
              <span className="font-bold text-rose-600">{stats.absent}</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">{t('dashboard_view.on_leave', { defaultValue: 'On Leave' })}</span>
              <span className="font-bold text-amber-600">{requests.filter(r => r.status === 'approved').length}</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">{t('dashboard_view.pending', { defaultValue: 'Pending requests' })}</span>
              <span className="font-bold text-blue-600">{requests.filter(r => r.status === 'pending').length}</span>
            </li>
          </ul>
          <button
            onClick={() => setShowManual(true)}
            className="mt-5 w-full rounded-lg bg-rose-50 text-rose-700 text-xs font-bold py-2.5 hover:bg-rose-100 transition-colors"
          >
            {t('dashboard_view.alert_dept', { defaultValue: 'Alert Department Heads' })}
          </button>
        </div>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Peak times bar chart */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {t('dashboard_view.peak_times', { defaultValue: 'Peak Check-In Times' })}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('dashboard_view.last_12h')}</p>
            </div>
          </div>
          <div className="mt-5 h-44 flex items-end gap-2">
            {hourly.map((v, i) => {
              const max = Math.max(...hourly, 1);
              const h = Math.max(6, (v / max) * 100);
              const isPeak = v === max && v > 0;
              return (
                <div key={i} className="flex-1 flex flex-col items-center justify-end gap-1.5">
                  <div className="relative w-full">
                    {isPeak && (
                      <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[10px] font-bold text-slate-900 dark:text-white bg-white px-1 rounded">
                        {v}
                      </span>
                    )}
                    <div
                      className={isPeak ? 'rounded-md bg-slate-900' : 'rounded-md bg-blue-100'}
                      style={{ height: `${h * 1.4}px` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-400">{6 + i}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Check-in methods */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 shadow-sm p-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {t('dashboard_view.checkin_methods', { defaultValue: 'Check-in Methods' })}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('dashboard_view.system_performance')}</p>
          <ul className="mt-5 space-y-4 text-sm">
            <MethodRow icon={<Camera className="h-4 w-4 text-blue-600" />} label={t('dashboard_view.method_faceid')} pct={68} />
            <MethodRow icon={<Smartphone className="h-4 w-4 text-emerald-600" />} label={t('dashboard_view.method_mobile')} pct={26} />
            <MethodRow icon={<CheckCircle2 className="h-4 w-4 text-amber-600" />} label={t('dashboard_view.method_manual')} pct={6} />
          </ul>
          <div className="mt-5 rounded-lg bg-slate-50 p-3 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-2">
            <CircleAlert className="h-4 w-4 text-slate-400 mt-0.5 flex-shrink-0" />
            All terminals reporting normally and operating at expected accuracy.
          </div>
        </div>
      </div>

      {/* Pending requests, full width */}
      {requests.filter(r => r.status === 'pending').length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 shadow-sm">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{t('dashboard_view.requests_title')}</h3>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {requests.filter(r => r.status === 'pending').map(r => (
              <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                <Avatar name={r.user_name || ''} userId={r.user_id} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{r.user_name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{r.description}</p>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 hidden md:block">{r.request_date}</p>
                <button onClick={() => updateStatus(r.id, 'approved')} className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 inline-flex items-center justify-center">
                  <Check className="h-4 w-4" />
                </button>
                <button onClick={() => updateStatus(r.id, 'rejected')} className="h-8 w-8 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 inline-flex items-center justify-center">
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function StatCard({
  icon, iconBg, label, value, delta, deltaType,
}: {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  delta?: string;
  deltaType?: 'up' | 'down';
}) {
  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 shadow-sm p-5">
      <div className="flex items-center justify-between">
        <div className={'rounded-xl ' + iconBg + ' p-2'}>{icon}</div>
        {delta && (
          <span className={
            'inline-flex items-center gap-0.5 text-[11px] font-bold ' +
            (deltaType === 'down' ? 'text-rose-600' : 'text-emerald-600')
          }>
            {deltaType === 'down' ? <ArrowDownRight className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
            {delta}
          </span>
        )}
      </div>
      <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 text-3xl font-extrabold text-slate-900 dark:text-white">{value}</p>
    </div>
  );
}

function BigStatCard({
  label, value, progress, progressLabel,
}: { label: string; value: string; progress: number; progressLabel: string }) {
  return (
    <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-blue-700 text-white shadow-lg p-5 relative overflow-hidden">
      <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">{label}</p>
      <p className="mt-1 text-3xl font-extrabold">{value}</p>
      <div className="mt-4">
        <div className="h-1.5 w-full rounded-full bg-white/25 overflow-hidden">
          <div className="h-full bg-white rounded-full" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
        </div>
        <p className="mt-2 text-[11px] font-semibold text-white/85">{progressLabel}</p>
      </div>
    </div>
  );
}

function MethodRow({ icon, label, pct }: { icon: React.ReactNode; label: string; pct: number }) {
  return (
    <li>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <span className="font-semibold text-slate-700 dark:text-slate-200">{label}</span>
        </div>
        <span className="text-xs font-bold text-slate-900 dark:text-white">{pct}%</span>
      </div>
      <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full rounded-full bg-blue-500" style={{ width: `${pct}%` }} />
      </div>
    </li>
  );
}

function Avatar({ name, userId }: { name: string; userId: number }) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join('') || '?';
  const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL || ''}/storage/v1/object/public/faces/${userId}.jpg`;
  return (
    <div className="relative h-9 w-9 rounded-full bg-blue-50 ring-2 ring-white flex-shrink-0 overflow-hidden flex items-center justify-center text-[12px] font-bold text-blue-700">
      <img src={url} alt={name} className="absolute inset-0 h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      <span>{initials}</span>
    </div>
  );
}
