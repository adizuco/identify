import React from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/Card';
import { Users, Building2, CalendarCheck, TrendingUp } from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';

interface StatsViewProps {
  entries: any[];
  users: any[];
  companies: any[];
  userRole: string;
  schedules?: any[];
}

const COLORS = ['#10b981', '#f59e0b'];

export default function StatsView({ entries, users, companies, userRole, schedules = [] }: StatsViewProps) {
  const { t } = useTranslation();

  const totalUsers = users.length;
  const totalCompanies = companies.length;
  const todayStr = new Date().toISOString().split('T')[0];
  const todayEntries = entries.filter(e => e.time.startsWith(todayStr)).length;

  // Weekly area chart data
  const weeklyData = React.useMemo(() => {
    const data = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const count = entries.filter(e => e.time.startsWith(dateStr)).length;
      data.push({
        name: d.toLocaleDateString('uz', { weekday: 'short' }),
        value: count
      });
    }
    return data;
  }, [entries]);

  // Daily In/Out bar chart
  const dailyInOut = React.useMemo(() => {
    const data = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const dayEntries = entries.filter(e => e.time.startsWith(dateStr));
      data.push({
        name: d.toLocaleDateString('uz', { weekday: 'short' }),
        in: dayEntries.filter(e => e.type === 'in').length,
        out: dayEntries.filter(e => e.type === 'out').length,
      });
    }
    return data;
  }, [entries]);

  // Late vs On-time pie chart
  const lateData = React.useMemo(() => {
    if (schedules.length === 0) return [];
    const inEntries = entries.filter(e => e.type === 'in');
    let lateCount = 0;
    let onTimeCount = 0;

    inEntries.forEach(entry => {
      const schedule = schedules.find((s: any) => s.user_id === entry.user_id);
      if (!schedule) { onTimeCount++; return; }
      const entryDate = new Date(entry.time);
      const [h, m] = schedule.start_time.split(':').map(Number);
      const schedDate = new Date(entryDate);
      schedDate.setHours(h, m, 0, 0);
      if (entryDate > schedDate) lateCount++;
      else onTimeCount++;
    });

    if (lateCount === 0 && onTimeCount === 0) return [];
    return [
      { name: t('stats.on_time'), value: onTimeCount },
      { name: t('stats.late'), value: lateCount },
    ];
  }, [entries, schedules, t]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-6 flex flex-col gap-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">{t('stats.total_users')}</span>
            <div className="p-2 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg text-indigo-600 dark:text-indigo-400">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white">{totalUsers}</h2>
        </Card>

        {userRole === 'super_admin' && (
          <Card className="p-6 flex flex-col gap-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">{t('stats.total_companies')}</span>
              <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-600 dark:text-blue-400">
                <Building2 className="h-4 w-4" />
              </div>
            </div>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white">{totalCompanies}</h2>
          </Card>
        )}

        <Card className="p-6 flex flex-col gap-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">{t('stats.today_entries')}</span>
            <div className="p-2 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg text-emerald-600 dark:text-emerald-400">
              <CalendarCheck className="h-4 w-4" />
            </div>
          </div>
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white">{todayEntries}</h2>
        </Card>

        {lateData.length > 0 && (
          <Card className="p-6 flex flex-col gap-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">{t('stats.late_percentage')}</span>
              <div className="p-2 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-amber-600 dark:text-amber-400">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white">
              {Math.round((lateData[1].value / (lateData[0].value + lateData[1].value)) * 100)}%
            </h2>
          </Card>
        )}
      </div>

      {/* Charts Grid - only for company_admin */}
      {userRole !== 'super_admin' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Weekly Attendance Area Chart */}
          <Card className="p-6 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-4">{t('stats.weekly_attendance')}</h3>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weeklyData}>
                  <defs>
                    <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', backgroundColor: 'rgba(255,255,255,0.95)' }} />
                  <Area type="monotone" dataKey="value" stroke="#4f46e5" strokeWidth={2} fillOpacity={1} fill="url(#colorValue)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Daily In/Out Bar Chart */}
          <Card className="p-6 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-4">{t('stats.daily_in_out')}</h3>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyInOut}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', backgroundColor: 'rgba(255,255,255,0.95)' }} />
                  <Legend />
                  <Bar dataKey="in" name={t('stats.in_count')} fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="out" name={t('stats.out_count')} fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* Late Pie Chart - only for company_admin */}
      {userRole !== 'super_admin' && lateData.length > 0 && (
        <Card className="p-6 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-4">{t('stats.late_percentage')}</h3>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={lateData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {lateData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  );
}
