import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { CheckCircle2, XCircle, RefreshCw, MapPin, Camera, CalendarClock, Building2, AlertTriangle } from 'lucide-react';

interface Props { companyId: number; }

interface Worker { id: number; full_name: string; }
interface Office { id: number; name: string; lat: number | null; lon: number | null; radius: number | null; }
interface Entry { id: number; user_id: number; type: string; time: string | null; created_at: string | null; method?: string | null; }

const Yes = () => <CheckCircle2 className="h-4 w-4 text-emerald-600 inline" />;
const No = () => <XCircle className="h-4 w-4 text-rose-500 inline" />;

function officeValid(o: Office) {
  return o.lat != null && o.lon != null && Number.isFinite(o.lat) && Number.isFinite(o.lon) && !(o.lat === 0 && o.lon === 0);
}

export default function AttendanceDiagnostics({ companyId }: Props) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [offices, setOffices] = useState<Office[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [faceIds, setFaceIds] = useState<Set<number>>(new Set());
  const [officeByUser, setOfficeByUser] = useState<Record<number, number>>({});
  const [schedByUser, setSchedByUser] = useState<Set<number>>(new Set());

  const load = async () => {
    setLoading(true);
    try {
      const [u, o, e, ub, sch] = await Promise.all([
        supabase.from('users').select('id, full_name').eq('company_id', companyId).eq('role', 'worker'),
        supabase.from('offices').select('id, name, lat, lon, radius').eq('company_id', companyId),
        supabase.from('entries').select('id, user_id, type, time, created_at, method').eq('company_id', companyId).order('created_at', { ascending: false }).limit(30),
        supabase.from('user_branches').select('user_id, office_id'),
        supabase.from('schedules').select('user_id').eq('company_id', companyId),
      ]);
      setWorkers((u.data as Worker[]) || []);
      setOffices((o.data as Office[]) || []);
      setEntries((e.data as Entry[]) || []);
      const obu: Record<number, number> = {};
      (ub.data || []).forEach((r: any) => { obu[r.user_id] = r.office_id; });
      setOfficeByUser(obu);
      setSchedByUser(new Set((sch.data || []).map((r: any) => r.user_id)));

      // Which users have a face photo enrolled in the `faces` bucket ({id}.jpg)
      try {
        const { data: files } = await supabase.storage.from('faces').list('', { limit: 1000 });
        const ids = new Set<number>();
        (files || []).forEach((f: any) => {
          const m = /^(\d+)\.jpe?g$/i.exec(f.name);
          if (m) ids.add(Number(m[1]));
        });
        setFaceIds(ids);
      } catch { /* bucket not listable from client — leave empty */ }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [companyId]);

  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const todayCount = entries.filter(e => e.created_at && new Date(e.created_at) >= todayStart).length;
  const validOffices = offices.filter(officeValid).length;
  const withFace = workers.filter(w => faceIds.has(w.id)).length;
  const withOffice = workers.filter(w => officeByUser[w.id]).length;
  const withSched = workers.filter(w => schedByUser.has(w.id)).length;

  const Stat = ({ icon, label, value, total, warn }: { icon: React.ReactNode; label: string; value: number; total?: number; warn?: boolean }) => (
    <div className={'rounded-xl bg-white dark:bg-slate-900 ring-1 p-4 ' + (warn ? 'ring-amber-300' : 'ring-slate-200 dark:ring-slate-800')}>
      <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-semibold">{icon}{label}</div>
      <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">{value}{total != null && <span className="text-base font-medium text-slate-400"> / {total}</span>}</p>
    </div>
  );

  if (loading) {
    return <div className="h-64 flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>;
  }

  const blockers: string[] = [];
  if (validOffices === 0) blockers.push(t('diagnostics.blocker_no_office', { defaultValue: 'No office has a valid location — check-ins are not geofenced.' }));
  if (workers.length > 0 && withFace === 0) blockers.push(t('diagnostics.blocker_no_face', { defaultValue: 'No worker has a Face ID photo enrolled — face match will fail.' }));

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">{t('diagnostics.title', { defaultValue: 'Attendance Diagnostics' })}</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('diagnostics.subtitle', { defaultValue: 'Why check-ins may not appear — readiness and raw data' })}</p>
        </div>
        <button onClick={load} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-bold hover:bg-blue-100">
          <RefreshCw className="h-3.5 w-3.5" /> {t('diagnostics.refresh', { defaultValue: 'Refresh' })}
        </button>
      </div>

      {blockers.length > 0 && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 ring-1 ring-amber-300 p-4">
          <p className="font-bold text-amber-800 dark:text-amber-300 inline-flex items-center gap-2"><AlertTriangle className="h-4 w-4" />{t('diagnostics.blockers', { defaultValue: 'Likely blockers' })}</p>
          <ul className="mt-2 space-y-1 text-sm text-amber-800 dark:text-amber-200 list-disc pl-6">
            {blockers.map((b, i) => <li key={i}>{b}</li>)}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat icon={<Building2 className="h-3.5 w-3.5" />} label={t('diagnostics.workers', { defaultValue: 'Workers' })} value={workers.length} />
        <Stat icon={<Camera className="h-3.5 w-3.5" />} label={t('diagnostics.with_face', { defaultValue: 'With Face ID' })} value={withFace} total={workers.length} warn={workers.length > 0 && withFace < workers.length} />
        <Stat icon={<MapPin className="h-3.5 w-3.5" />} label={t('diagnostics.with_office', { defaultValue: 'With office' })} value={withOffice} total={workers.length} warn={workers.length > 0 && withOffice < workers.length} />
        <Stat icon={<CalendarClock className="h-3.5 w-3.5" />} label={t('diagnostics.with_schedule', { defaultValue: 'With schedule' })} value={withSched} total={workers.length} warn={workers.length > 0 && withSched < workers.length} />
        <Stat icon={<CheckCircle2 className="h-3.5 w-3.5" />} label={t('diagnostics.today_entries', { defaultValue: "Today's check-ins" })} value={todayCount} />
      </div>

      {/* Offices */}
      <Section title={t('diagnostics.offices', { defaultValue: 'Offices (geolocation)' })}>
        <table className="w-full text-sm">
          <thead className="text-[10px] uppercase tracking-wider text-slate-400">
            <tr><Th>{t('diagnostics.col_name', { defaultValue: 'Name' })}</Th><Th>{t('diagnostics.col_coords', { defaultValue: 'Coordinates' })}</Th><Th>{t('diagnostics.col_radius', { defaultValue: 'Radius' })}</Th><Th>{t('diagnostics.col_status', { defaultValue: 'Status' })}</Th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {offices.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-slate-400">{t('diagnostics.no_offices', { defaultValue: 'No offices' })}</td></tr>}
            {offices.map(o => (
              <tr key={o.id}>
                <Td className="font-semibold text-slate-900 dark:text-white">{o.name}</Td>
                <Td className="font-mono text-xs">{o.lat != null && o.lon != null ? `${Number(o.lat).toFixed(5)}, ${Number(o.lon).toFixed(5)}` : '—'}</Td>
                <Td>{o.radius ?? '—'} m</Td>
                <Td>{officeValid(o) ? <span className="text-emerald-600 font-semibold inline-flex items-center gap-1"><Yes /> {t('diagnostics.valid', { defaultValue: 'Valid' })}</span> : <span className="text-rose-500 font-semibold inline-flex items-center gap-1"><No /> {t('diagnostics.invalid', { defaultValue: 'No coordinates' })}</span>}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      {/* Worker readiness */}
      <Section title={t('diagnostics.readiness', { defaultValue: 'Worker readiness' })}>
        <table className="w-full text-sm">
          <thead className="text-[10px] uppercase tracking-wider text-slate-400">
            <tr><Th>{t('diagnostics.col_name', { defaultValue: 'Name' })}</Th><Th>{t('diagnostics.with_face', { defaultValue: 'Face ID' })}</Th><Th>{t('diagnostics.with_office', { defaultValue: 'Office' })}</Th><Th>{t('diagnostics.with_schedule', { defaultValue: 'Schedule' })}</Th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {workers.map(w => (
              <tr key={w.id}>
                <Td className="font-semibold text-slate-900 dark:text-white">{w.full_name} <span className="text-slate-400 font-normal">#{w.id}</span></Td>
                <Td>{faceIds.has(w.id) ? <Yes /> : <No />}</Td>
                <Td>{officeByUser[w.id] ? <Yes /> : <No />}</Td>
                <Td>{schedByUser.has(w.id) ? <Yes /> : <No />}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      {/* Raw recent entries */}
      <Section title={t('diagnostics.recent_raw', { defaultValue: 'Recent check-ins (raw)' })}>
        <table className="w-full text-sm">
          <thead className="text-[10px] uppercase tracking-wider text-slate-400">
            <tr><Th>{t('diagnostics.col_worker', { defaultValue: 'Worker' })}</Th><Th>{t('diagnostics.col_type', { defaultValue: 'Type' })}</Th><Th>created_at</Th><Th>time (text)</Th><Th>{t('diagnostics.col_method', { defaultValue: 'Method' })}</Th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {entries.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-slate-400">{t('diagnostics.no_entries', { defaultValue: 'No check-ins recorded yet' })}</td></tr>}
            {entries.map(e => {
              const wname = workers.find(w => w.id === e.user_id)?.full_name || '#' + e.user_id;
              return (
                <tr key={e.id}>
                  <Td className="font-medium">{wname}</Td>
                  <Td><span className={'px-1.5 py-0.5 rounded text-xs font-bold ' + (e.type === 'in' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600')}>{e.type}</span></Td>
                  <Td className="font-mono text-xs">{e.created_at ? new Date(e.created_at).toLocaleString() : '—'}</Td>
                  <Td className="font-mono text-xs text-slate-400">{e.time || '—'}</Td>
                  <Td className="text-xs">{e.method || 'Face ID'}</Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 shadow-sm overflow-hidden">
      <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800"><h3 className="font-bold text-slate-900 dark:text-white text-sm">{title}</h3></div>
      <div className="overflow-x-auto px-5 py-2">{children}</div>
    </div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="text-left font-bold py-2 pr-4">{children}</th>;
}
function Td({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <td className={'py-2.5 pr-4 text-slate-700 dark:text-slate-200 ' + className}>{children}</td>;
}
