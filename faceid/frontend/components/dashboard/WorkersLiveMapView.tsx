"use client";
import { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import dynamic from 'next/dynamic';
import { supabase } from '@/lib/supabase';
import { Card } from '@/components/ui/Card';
import { MapPin, Battery, Clock, Users } from 'lucide-react';

const LiveMap = dynamic(() => import('@/components/dashboard/WorkersLiveMap'), {
  ssr: false,
  loading: () => (
    <div className="h-[600px] bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-slate-500">
      Xarita yuklanmoqda...
    </div>
  ),
});

interface ActiveWorker {
  id: number;
  full_name: string;
  avatar_url: string | null;
  last_lat: number;
  last_lng: number;
  last_location_at: string;
  position?: string;
}

interface Props {
  companyId: number;
}

export default function WorkersLiveMapView({ companyId }: Props) {
  const { t } = useTranslation();
  const [workers, setWorkers] = useState<ActiveWorker[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  async function fetchActive() {
    const { data } = await supabase
      .from('users')
      .select('id, full_name, avatar_url, last_lat, last_lng, last_location_at, position')
      .eq('company_id', companyId)
      .eq('is_on_shift', true)
      .not('last_lat', 'is', null)
      .not('last_lng', 'is', null);
    setWorkers((data as ActiveWorker[]) || []);
    setLoading(false);
  }

  // Debounced refetch: location updates fire very frequently; coalesce them.
  const fetchActiveRef = useRef<() => void>(() => {});
  useEffect(() => { fetchActiveRef.current = fetchActive; });
  const refetchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleRefetch = useCallback(() => {
    if (refetchTimer.current) clearTimeout(refetchTimer.current);
    refetchTimer.current = setTimeout(() => fetchActiveRef.current(), 800);
  }, []);

  useEffect(() => {
    fetchActive();
    const interval = setInterval(fetchActive, 30_000);
    const channel = supabase
      .channel('workers-live-' + companyId)
      .on(
        'postgres_changes',
        // Scope to this company so every other tenant's location pings don't refetch.
        { event: 'UPDATE', schema: 'public', table: 'users', filter: `company_id=eq.${companyId}` },
        () => scheduleRefetch(),
      )
      .subscribe();
    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [companyId, scheduleRefetch]);

  const center = useMemo<[number, number]>(() => {
    if (workers.length === 0) return [41.3111, 69.2401];
    const lat = workers.reduce((s, w) => s + w.last_lat, 0) / workers.length;
    const lng = workers.reduce((s, w) => s + w.last_lng, 0) / workers.length;
    return [lat, lng];
  }, [workers]);

  function minutesAgo(iso: string): number {
    return Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Jonli xarita
        </h2>
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Users className="h-4 w-4" />
          <span>{workers.length} ta xodim ishda</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <Card className="lg:col-span-3 p-0 overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800">
          <div className="h-[600px]">
            <LiveMap
              workers={workers}
              center={center}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          </div>
        </Card>

        <Card className="p-4 border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900 max-h-[600px] overflow-y-auto">
          <h3 className="font-bold text-sm uppercase tracking-wider text-slate-500 mb-3">
            {t('live_map.active_workers')}
          </h3>
          {loading ? (
            <div className="text-sm text-slate-400">{t('common.loading')}</div>
          ) : workers.length === 0 ? (
            <div className="text-sm text-slate-400">{t('live_map.empty')}</div>
          ) : (
            <div className="space-y-2">
              {workers.map((w) => {
                const mins = minutesAgo(w.last_location_at);
                const stale = mins > 10;
                return (
                  <button
                    key={w.id}
                    onClick={() => setSelectedId(w.id)}
                    className={`w-full text-left p-3 rounded-lg transition-colors ${
                      selectedId === w.id
                        ? 'bg-indigo-50 dark:bg-indigo-900/30 ring-1 ring-indigo-200 dark:ring-indigo-700'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="font-medium text-sm text-slate-900 dark:text-white truncate">
                      {w.full_name}
                    </div>
                    {w.position && (
                      <div className="text-xs text-slate-500 truncate">{w.position}</div>
                    )}
                    <div className="flex items-center gap-3 mt-1 text-xs">
                      <span className={stale ? 'text-amber-600' : 'text-emerald-600'}>
                        <Clock className="h-3 w-3 inline mr-1" />
                        {mins < 1 ? 'hozir' : `${mins} daq oldin`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
