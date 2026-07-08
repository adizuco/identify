import React, { useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { AlertTriangle, CheckCircle, Download } from 'lucide-react';

interface ReportViewProps {
  companyId: number;
  userRole: string;
}

interface Worker {
  id: number;
  full_name: string;
  base_salary?: number;
  department_id?: number | null;
  position_id?: number | null;
}

export default function ReportView({ companyId, userRole }: ReportViewProps) {
  const { t } = useTranslation();
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [entries, setEntries] = useState<any[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [fines, setFines] = useState<any[]>([]);
  const [bonuses, setBonuses] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [positions, setPositions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  useEffect(() => { fetchData(); }, [selectedMonth]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [year, month] = selectedMonth.split('-').map(Number);
      const startDate = new Date(year, month - 1, 1).toISOString();
      const endDate = new Date(year, month, 0, 23, 59, 59).toISOString();
      const startDateOnly = startDate.slice(0, 10);
      const endDateOnly = endDate.slice(0, 10);

      let workersQuery = supabase.from('users').select('id, full_name, base_salary, department_id, position_id').eq('role', 'worker');
      let entriesQuery = supabase.from('entries').select('*').gte('time', startDate).lte('time', endDate);
      let schedulesQuery = supabase.from('schedules').select('user_id, start_time');
      let finesQuery = supabase.from('fine_charges').select('*').gte('charged_date', startDateOnly).lte('charged_date', endDateOnly);
      let bonusesQuery = supabase.from('salary_bonuses').select('*').gte('bonus_date', startDateOnly).lte('bonus_date', endDateOnly);
      let paymentsQuery = supabase.from('salary_payments').select('*').gte('payment_date', startDateOnly).lte('payment_date', endDateOnly);
      let deptQuery = supabase.from('departments').select('id, name');
      let posQuery = supabase.from('positions').select('id, name');

      if (userRole !== 'super_admin') {
        workersQuery = workersQuery.eq('company_id', companyId);
        entriesQuery = entriesQuery.eq('company_id', companyId);
        schedulesQuery = schedulesQuery.eq('company_id', companyId);
        finesQuery = finesQuery.eq('company_id', companyId);
        bonusesQuery = bonusesQuery.eq('company_id', companyId);
        paymentsQuery = paymentsQuery.eq('company_id', companyId);
        deptQuery = deptQuery.eq('company_id', companyId);
        posQuery = posQuery.eq('company_id', companyId);
      }

      const [w, e, s, f, b, p, d, po] = await Promise.all([
        workersQuery, entriesQuery, schedulesQuery, finesQuery, bonusesQuery, paymentsQuery, deptQuery, posQuery
      ]);

      setWorkers(w.data || []);
      setEntries(e.data || []);
      setSchedules(s.data || []);
      setFines(f.data || []);
      setBonuses(b.data || []);
      setPayments(p.data || []);
      setDepartments(d.data || []);
      setPositions(po.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const deptName = (id?: number | null) => departments.find(x => x.id === id)?.name || '—';
  const posName = (id?: number | null) => positions.find(x => x.id === id)?.name || '—';

  const reportData = useMemo(() => {
    return workers.map(worker => {
      const workerEntries = entries.filter(e => e.user_id === worker.id && e.type === 'in');
      const uniqueDays = new Set(workerEntries.map(e => e.time.split('T')[0]));
      const daysPresent = uniqueDays.size;

      const schedule = schedules.find(s => s.user_id === worker.id);
      let lateCount = 0;
      if (schedule) {
        const [schedH, schedM] = schedule.start_time.split(':').map(Number);
        workerEntries.forEach(e => {
          const d = new Date(e.time);
          const entryMinutes = d.getHours() * 60 + d.getMinutes();
          const schedMinutes = schedH * 60 + schedM;
          if (entryMinutes > schedMinutes) lateCount++;
        });
      }

      const onTimeRate = workerEntries.length > 0
        ? Math.round(((workerEntries.length - lateCount) / workerEntries.length) * 100)
        : 0;

      const finesAmt = fines
        .filter(f => f.user_id === worker.id)
        .reduce((acc, x) => acc + Number(x.amount || 0), 0);
      const bonusesAmt = bonuses
        .filter(b => b.user_id === worker.id)
        .reduce((acc, x) => acc + Number(x.amount || 0), 0);
      const paidAmt = payments
        .filter(p => p.user_id === worker.id)
        .reduce((acc, x) => acc + Number(x.amount || 0), 0);

      return {
        id: worker.id,
        name: worker.full_name,
        department: deptName(worker.department_id),
        position: posName(worker.position_id),
        daysPresent,
        lateCount,
        onTimeRate,
        fines: finesAmt,
        bonuses: bonusesAmt,
        paid: paidAmt,
        baseSalary: Number(worker.base_salary || 0),
        net: Number(worker.base_salary || 0) + bonusesAmt - finesAmt,
      };
    }).sort((a, b) => b.daysPresent - a.daysPresent);
  }, [workers, entries, schedules, fines, bonuses, payments, departments, positions]);

  const exportCSV = () => {
    const headers = [
      t('reports.table.name'),
      t('employee_modal.department'),
      t('employee_modal.position'),
      t('reports.table.days_present'),
      t('reports.table.late_count'),
      t('reports.table.on_time_rate') + ' %',
      t('payments.base_salary'),
      t('payments.bonuses'),
      t('payments.fines_total'),
      t('payments.paid'),
      t('payments.total'),
    ];
    const rows = reportData.map(r => [
      r.name, r.department, r.position, r.daysPresent, r.lateCount, r.onTimeRate,
      r.baseSalary, r.bonuses, r.fines, r.paid, r.net,
    ]);
    const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report_${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="h-64 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('reports.title')}</h2>
        <div className="flex items-center gap-3 flex-wrap">
          <input
            type="month"
            value={selectedMonth}
            onChange={e => setSelectedMonth(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
          <Button variant="ghost" size="sm" onClick={exportCSV} className="gap-1">
            <Download className="h-4 w-4" />
            CSV
          </Button>
        </div>
      </div>

      <Card className="overflow-x-auto border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/50 dark:bg-slate-900/50 hover:bg-transparent">
              <TableHead>{t('reports.table.name')}</TableHead>
              <TableHead>{t('employee_modal.department')}</TableHead>
              <TableHead>{t('employee_modal.position')}</TableHead>
              <TableHead className="text-center">{t('reports.table.days_present')}</TableHead>
              <TableHead className="text-center">{t('reports.table.late_count')}</TableHead>
              <TableHead className="text-center">{t('reports.table.on_time_rate')}</TableHead>
              <TableHead className="text-right">{t('payments.bonuses')}</TableHead>
              <TableHead className="text-right">{t('payments.fines_total')}</TableHead>
              <TableHead className="text-right">{t('payments.total')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reportData.map((row) => (
              <TableRow key={row.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                <TableCell className="font-semibold text-slate-900 dark:text-white">{row.name}</TableCell>
                <TableCell className="text-slate-500 dark:text-slate-400 text-sm">{row.department}</TableCell>
                <TableCell className="text-slate-500 dark:text-slate-400 text-sm">{row.position}</TableCell>
                <TableCell className="text-center">
                  <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20 dark:bg-indigo-900/20 dark:text-indigo-400">
                    {row.daysPresent}
                  </span>
                </TableCell>
                <TableCell className="text-center">
                  {row.lateCount > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-900/20 dark:text-amber-400">
                      <AlertTriangle className="h-3 w-3" />
                      {row.lateCount}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-900/20 dark:text-emerald-400">
                      <CheckCircle className="h-3 w-3" />
                      0
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-center">
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-14 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${row.onTimeRate >= 80 ? 'bg-emerald-500' : row.onTimeRate >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                        style={{ width: `${row.onTimeRate}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{row.onTimeRate}%</span>
                  </div>
                </TableCell>
                <TableCell className="text-right text-emerald-600 font-medium">+{row.bonuses.toLocaleString()}</TableCell>
                <TableCell className="text-right text-red-600 font-medium">−{row.fines.toLocaleString()}</TableCell>
                <TableCell className="text-right font-bold text-slate-900 dark:text-white">{row.net.toLocaleString()}</TableCell>
              </TableRow>
            ))}
            {reportData.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-slate-500 dark:text-slate-400 py-8">
                  {t('common.no_data')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
