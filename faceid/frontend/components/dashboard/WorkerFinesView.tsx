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

interface Props {
  userId: number;
}

const TYPE_COLORS: Record<string, string> = {
  late_arrival: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-900/20 dark:text-red-400',
  no_show: 'bg-pink-50 text-pink-700 ring-pink-600/20 dark:bg-pink-900/20 dark:text-pink-400',
  missing_day: 'bg-purple-50 text-purple-700 ring-purple-600/20 dark:bg-purple-900/20 dark:text-purple-400',
  early_leave: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-900/20 dark:text-amber-400',
};

export default function WorkerFinesView({ userId }: Props) {
  const { t } = useTranslation();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, [userId]);

  useEffect(() => {
    const channel = supabase
      .channel('worker-fines-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fine_charges' }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('fine_charges')
        .select('*')
        .eq('user_id', userId)
        .order('charged_date', { ascending: false });
      setItems(data || []);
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

  const total = items.reduce((acc, x) => acc + Number(x.amount || 0), 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('sidebar.my_fines')}</h2>

      <Card className="p-5 border-0 ring-1 ring-red-100 dark:ring-red-900/30 bg-red-50 dark:bg-red-900/10">
        <p className="text-sm font-medium text-red-700 dark:text-red-400 uppercase">{t('payments.fines_total')}</p>
        <p className="text-3xl font-extrabold text-red-700 dark:text-red-400 mt-1">{total.toLocaleString()} so'm</p>
      </Card>

      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent bg-slate-50/50 dark:bg-slate-900/50">
              <TableHead>{t('attendance.table.time')}</TableHead>
              <TableHead>{t('fines.table.types')}</TableHead>
              <TableHead>{t('payments.amount')}</TableHead>
              <TableHead>{t('payments.modal.note')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map(c => (
              <TableRow key={c.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                <TableCell className="text-slate-500 text-sm">{c.charged_date}</TableCell>
                <TableCell>
                  {c.fine_type ? (
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TYPE_COLORS[c.fine_type] || ''}`}>
                      {t(`fines.types.${c.fine_type}`)}
                    </span>
                  ) : '—'}
                </TableCell>
                <TableCell className="font-semibold text-red-600">−{Number(c.amount).toLocaleString()}</TableCell>
                <TableCell className="text-slate-500 text-sm">{c.reason || '—'}</TableCell>
              </TableRow>
            ))}
            {items.length === 0 && (
              <TableRow><TableCell colSpan={4} className="text-center py-8 text-slate-500">{t('common.no_data')}</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
