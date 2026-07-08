import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { Plus } from 'lucide-react';

interface Props {
  userId: number;
  companyId: number;
}

const LABEL_CLASS = 'text-sm font-medium text-slate-700 dark:text-slate-300';
const INPUT_CLASS =
  'flex h-9 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-600 dark:text-white';

export default function WorkerRequestsView({ userId, companyId }: Props) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    description: '',
    request_date: new Date().toISOString().slice(0, 10),
    start_time: '09:00',
    end_time: '18:00',
  });

  useEffect(() => { fetchData(); }, [userId]);

  useEffect(() => {
    const channel = supabase
      .channel('worker-requests-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'extra_work_requests' }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('extra_work_requests')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      setItems(data || []);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('extra_work_requests').insert({
        company_id: companyId,
        user_id: userId,
        description: form.description,
        request_date: form.request_date,
        start_time: form.start_time || null,
        end_time: form.end_time || null,
        status: 'pending',
      });
      if (error) throw error;
      toast(t('messages.updated'), 'success');
      setShowCreate(false);
      setForm({ description: '', request_date: new Date().toISOString().slice(0, 10), start_time: '09:00', end_time: '18:00' });
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('sidebar.my_requests')}</h2>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          {t('worker_requests.create')}
        </Button>
      </div>

      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent bg-slate-50/50 dark:bg-slate-900/50">
              <TableHead>{t('requests.table.date')}</TableHead>
              <TableHead>{t('requests.table.description')}</TableHead>
              <TableHead>{t('requests.table.time')}</TableHead>
              <TableHead>{t('requests.table.status')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map(r => (
              <TableRow key={r.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                <TableCell className="text-slate-500 dark:text-slate-400">{r.request_date}</TableCell>
                <TableCell className="text-slate-700 dark:text-slate-300 max-w-xs">{r.description}</TableCell>
                <TableCell className="text-slate-500 dark:text-slate-400">
                  {r.start_time && r.end_time ? `${r.start_time.slice(0, 5)} - ${r.end_time.slice(0, 5)}` : '—'}
                </TableCell>
                <TableCell>
                  <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset ${
                    r.status === 'approved'
                      ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-900/20 dark:text-emerald-400'
                      : r.status === 'rejected'
                      ? 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-900/20 dark:text-red-400'
                      : 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-900/20 dark:text-amber-400'
                  }`}>
                    {t(`requests.status.${r.status}`)}
                  </span>
                </TableCell>
              </TableRow>
            ))}
            {items.length === 0 && (
              <TableRow><TableCell colSpan={4} className="text-center py-8 text-slate-500">{t('common.no_data')}</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title={t('worker_requests.create')}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className={LABEL_CLASS}>{t('requests.table.description')}</label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              className="flex w-full rounded-md border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-600"
              placeholder={t('worker_requests.desc_placeholder')}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-2">
              <label className={LABEL_CLASS}>{t('requests.table.date')}</label>
              <input
                type="date"
                required
                value={form.request_date}
                onChange={e => setForm({ ...form, request_date: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-2">
              <label className={LABEL_CLASS}>{t('profile.start_time')}</label>
              <input
                type="time"
                value={form.start_time}
                onChange={e => setForm({ ...form, start_time: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-2">
              <label className={LABEL_CLASS}>{t('profile.end_time')}</label>
              <input
                type="time"
                value={form.end_time}
                onChange={e => setForm({ ...form, end_time: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>{t('users.modal.cancel')}</Button>
            <Button type="submit">{t('users.modal.save')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
