'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { ChevronLeft, ChevronRight, Users } from 'lucide-react';

interface Props {
  companyId: number;
}

interface DayStat {
  present: Set<number>;
  late: number;
  total: number;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function AttendanceCalendar({ companyId }: Props) {
  const { t } = useTranslation();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [stats, setStats] = useState<Record<string, DayStat>>({});
  const [totalWorkers, setTotalWorkers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    fetchMonth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursor, companyId]);

  const fetchMonth = async () => {
    setLoading(true);
    try {
      const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
      const end = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);

      const { count } = await supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', companyId)
        .eq('role', 'worker');
      setTotalWorkers(count || 0);

      const { data: entries } = await supabase
        .from('entries')
        .select('user_id, type, time, is_late')
        .eq('company_id', companyId)
        .gte('time', start.toISOString())
        .lt('time', end.toISOString());

      const map: Record<string, DayStat> = {};
      (entries || []).forEach((e: any) => {
        const d = new Date(e.time);
        const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
        const s = map[key] || (map[key] = { present: new Set(), late: 0, total: 0 });
        if (e.type === 'in') {
          s.present.add(e.user_id);
          if (e.is_late) s.late += 1;
        }
        s.total += 1;
      });
      setStats(map);
    } finally {
      setLoading(false);
    }
  };

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1);
    // JS: 0=Sun..6=Sat → convert to Mon-first index
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const arr: ({ day: number; key: string } | null)[] = [];
    for (let i = 0; i < startOffset; i++) arr.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      arr.push({ day, key: `${year}-${month + 1}-${day}` });
    }
    return arr;
  }, [cursor]);

  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;

  const move = (delta: number) => {
    setSelected(null);
    setCursor((c) => new Date(c.getFullYear(), c.getMonth() + delta, 1));
  };

  const selectedStat = selected ? stats[selected] : null;
  const selectedLabel = useMemo(() => {
    if (!selected) return '';
    const [y, m, d] = selected.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }, [selected]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Calendar */}
      <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 shadow-sm p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">{monthLabel}</h3>
          <div className="flex items-center gap-1">
            <button onClick={() => move(-1)} className="h-8 w-8 rounded-lg ring-1 ring-slate-200 dark:ring-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center text-slate-600 dark:text-slate-300">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button onClick={() => setCursor(new Date(today.getFullYear(), today.getMonth(), 1))} className="h-8 px-3 rounded-lg ring-1 ring-slate-200 dark:ring-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300">
              {t('calendar.today', { defaultValue: 'Today' })}
            </button>
            <button onClick={() => move(1)} className="h-8 w-8 rounded-lg ring-1 ring-slate-200 dark:ring-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center text-slate-600 dark:text-slate-300">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((w) => (
            <div key={w} className="text-center text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500 py-1">
              {w}
            </div>
          ))}
          {cells.map((cell, i) => {
            if (!cell) return <div key={`e-${i}`} />;
            const s = stats[cell.key];
            const present = s ? s.present.size : 0;
            const isToday = cell.key === todayKey;
            const isSelected = cell.key === selected;
            const ratio = totalWorkers > 0 ? present / totalWorkers : 0;
            // Background intensity based on attendance ratio
            let bg = 'bg-slate-50 dark:bg-slate-800/40';
            if (present > 0) {
              if (ratio >= 0.8) bg = 'bg-emerald-500 text-white';
              else if (ratio >= 0.5) bg = 'bg-emerald-300 dark:bg-emerald-600 text-emerald-900 dark:text-white';
              else bg = 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300';
            }
            return (
              <button
                key={cell.key}
                onClick={() => setSelected(cell.key)}
                className={
                  'relative aspect-square rounded-xl flex flex-col items-center justify-center transition-all ' +
                  bg + ' ' +
                  (isToday ? 'ring-2 ring-blue-500' : 'ring-1 ring-transparent') + ' ' +
                  (isSelected ? 'ring-2 ring-blue-600 scale-[1.03]' : 'hover:ring-2 hover:ring-blue-300')
                }
              >
                <span className={'text-sm font-bold ' + (present === 0 ? 'text-slate-500 dark:text-slate-400' : '')}>{cell.day}</span>
                {present > 0 && (
                  <span className={'text-[10px] font-semibold ' + (ratio >= 0.8 ? 'text-white/90' : '')}>{present}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-4 flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-100 dark:bg-emerald-900/40" /> {t('calendar.low', { defaultValue: 'Low' })}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-300 dark:bg-emerald-600" /> {t('calendar.medium', { defaultValue: 'Medium' })}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-500" /> {t('calendar.high', { defaultValue: 'High' })}</span>
          {loading && <span className="ml-auto animate-pulse">…</span>}
        </div>
      </div>

      {/* Day detail */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 shadow-sm p-5">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          {selected ? selectedLabel : t('calendar.select_day', { defaultValue: 'Select a day' })}
        </h3>
        {selectedStat ? (
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300 inline-flex items-center gap-2"><Users className="h-4 w-4 text-emerald-600" /> {t('calendar.present', { defaultValue: 'Present' })}</span>
              <span className="font-extrabold text-slate-900 dark:text-white">{selectedStat.present.size} / {totalWorkers}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">{t('calendar.late', { defaultValue: 'Late' })}</span>
              <span className="font-bold text-amber-600">{selectedStat.late}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">{t('calendar.absent', { defaultValue: 'Absent' })}</span>
              <span className="font-bold text-rose-600">{Math.max(0, totalWorkers - selectedStat.present.size)}</span>
            </div>
            <div className="pt-2">
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${totalWorkers > 0 ? (selectedStat.present.size / totalWorkers) * 100 : 0}%` }} />
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-400 dark:text-slate-500">
            {t('calendar.tap_hint', { defaultValue: 'Tap a day to see attendance details.' })}
          </p>
        )}
      </div>
    </div>
  );
}
