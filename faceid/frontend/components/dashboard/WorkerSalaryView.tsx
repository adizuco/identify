import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { Card } from '@/components/ui/Card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { Wallet, Gift, Ban, BadgeCheck, Coins, Calculator } from 'lucide-react';

interface Props {
  userId: number;
  baseSalary: number;
}

const fmt = (n: number) => Number(n || 0).toLocaleString() + " so'm";

export default function WorkerSalaryView({ userId, baseSalary }: Props) {
  const { t } = useTranslation();
  const [bonuses, setBonuses] = useState(0);
  const [finesTotal, setFinesTotal] = useState(0);
  const [paid, setPaid] = useState(0);
  const [payments, setPayments] = useState<any[]>([]);
  const [bonusList, setBonusList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, [userId]);

  useEffect(() => {
    const channel = supabase
      .channel('worker-salary-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'salary_payments' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'salary_bonuses' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fine_charges' }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [b, f, p] = await Promise.all([
        supabase.from('salary_bonuses').select('*').eq('user_id', userId).order('bonus_date', { ascending: false }),
        supabase.from('fine_charges').select('amount').eq('user_id', userId),
        supabase.from('salary_payments').select('*').eq('user_id', userId).order('payment_date', { ascending: false }),
      ]);
      setBonusList(b.data || []);
      setBonuses((b.data || []).reduce((acc: number, x: any) => acc + Number(x.amount || 0), 0));
      setFinesTotal((f.data || []).reduce((acc: number, x: any) => acc + Number(x.amount || 0), 0));
      setPaid((p.data || []).reduce((acc: number, x: any) => acc + Number(x.amount || 0), 0));
      setPayments(p.data || []);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  const total = Number(baseSalary || 0) + bonuses - finesTotal;
  const remaining = total - paid;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('payments.history_title')}</h2>

      <Card className="p-6 border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">{t('payments.calculated_title')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
          <Tile color="indigo" icon={<Coins className="h-5 w-5" />} label={t('payments.base_salary')} value={fmt(baseSalary)} />
          <Tile color="emerald" icon={<Gift className="h-5 w-5" />} label={t('payments.bonuses')} value={fmt(bonuses)} />
          <Tile color="red" icon={<Ban className="h-5 w-5" />} label={t('payments.fines_total')} value={fmt(finesTotal)} />
          <Tile color="blue" icon={<BadgeCheck className="h-5 w-5" />} label={t('payments.paid')} value={fmt(paid)} />
          <Tile color="amber" icon={<Calculator className="h-5 w-5" />} label={t('payments.remaining')} value={fmt(remaining)} />
        </div>
        <div className="flex items-center justify-between p-4 rounded-xl bg-slate-100 dark:bg-slate-800">
          <span className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase">{t('payments.total')}</span>
          <span className="text-2xl font-extrabold text-slate-900 dark:text-white">{fmt(total)}</span>
        </div>
      </Card>

      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">{t('payments.view_history')}</h3>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent bg-slate-50/50 dark:bg-slate-900/50">
              <TableHead>{t('payments.salary_type')}</TableHead>
              <TableHead>{t('payments.amount')}</TableHead>
              <TableHead>{t('payments.start_date')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map(p => (
              <TableRow key={p.id}>
                <TableCell>{p.month} {p.year}</TableCell>
                <TableCell className="font-semibold">{fmt(Number(p.amount))}</TableCell>
                <TableCell className="text-slate-500">{p.payment_date}</TableCell>
              </TableRow>
            ))}
            {payments.length === 0 && (
              <TableRow><TableCell colSpan={3} className="text-center py-6 text-slate-500">{t('payments.table.empty')}</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {bonusList.length > 0 && (
        <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">{t('payments.bonuses')}</h3>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent bg-slate-50/50 dark:bg-slate-900/50">
                <TableHead>{t('attendance.table.time')}</TableHead>
                <TableHead>{t('payments.amount')}</TableHead>
                <TableHead>{t('payments.modal.note')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bonusList.map(b => (
                <TableRow key={b.id}>
                  <TableCell className="text-slate-500">{b.bonus_date}</TableCell>
                  <TableCell className="font-semibold text-emerald-600">+{fmt(Number(b.amount))}</TableCell>
                  <TableCell className="text-slate-500">{b.reason || '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}

function Tile({ color, icon, label, value }: { color: string; icon: React.ReactNode; label: string; value: string }) {
  const colorMap: Record<string, string> = {
    indigo: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-300 ring-indigo-200 dark:ring-indigo-800',
    emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300 ring-emerald-200 dark:ring-emerald-800',
    red: 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300 ring-red-200 dark:ring-red-800',
    blue: 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300 ring-blue-200 dark:ring-blue-800',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300 ring-amber-200 dark:ring-amber-800',
  };
  return (
    <div className={`p-4 rounded-xl ring-1 ${colorMap[color]} flex flex-col gap-2`}>
      <div className="flex items-center gap-2 text-xs font-medium uppercase opacity-80">
        {icon}
        {label}
      </div>
      <p className="text-xl font-bold">{value}</p>
    </div>
  );
}
