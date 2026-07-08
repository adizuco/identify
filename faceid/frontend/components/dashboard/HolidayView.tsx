import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Plus, Trash2, Calendar } from 'lucide-react';

interface Holiday {
  id: number;
  company_id: number;
  date: string;
  name: string;
  created_at: string;
}

interface HolidayViewProps {
  companyId: number;
}

const LABEL_CLASS = 'text-sm font-medium text-slate-700 dark:text-slate-300';
const INPUT_CLASS =
  'flex h-9 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-600 dark:text-white';

export default function HolidayView({ companyId }: HolidayViewProps) {
  const { t } = useTranslation();
  const { toast } = useToast();

  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newHolidayName, setNewHolidayName] = useState('');
  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<{
    open: boolean;
    id: number | null;
    name: string;
  }>({ open: false, id: null, name: '' });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('holidays')
        .select('*')
        .eq('company_id', companyId)
        .order('date', { ascending: true });

      if (error) throw error;
      if (data) setHolidays(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('holidays').insert({
        company_id: companyId,
        date: newHolidayDate,
        name: newHolidayName,
      });

      if (error) throw error;

      toast(t('messages.holiday_created'), 'success');
      setNewHolidayName('');
      setNewHolidayDate('');
      setShowAddModal(false);
      fetchData();
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const { error } = await supabase.from('holidays').delete().eq('id', id);

      if (error) throw error;

      toast(t('messages.holiday_deleted'), 'success');
      fetchData();
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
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
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          {t('holidays.title')}
        </h2>
        <Button onClick={() => setShowAddModal(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          {t('holidays.add_button')}
        </Button>
      </div>

      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent bg-slate-50/50 dark:bg-slate-900/50">
              <TableHead>{t('holidays.table.date')}</TableHead>
              <TableHead>{t('holidays.table.name')}</TableHead>
              <TableHead className="text-right">
                {t('holidays.table.actions')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {holidays.map((holiday) => (
              <TableRow
                key={holiday.id}
                className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <TableCell>
                  <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20 dark:bg-indigo-900/20 dark:text-indigo-400">
                    <Calendar className="h-3 w-3" />
                    {formatDate(holiday.date)}
                  </span>
                </TableCell>
                <TableCell className="font-semibold text-slate-900 dark:text-white">
                  {holiday.name}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                    onClick={() =>
                      setDeleteConfirm({
                        open: true,
                        id: holiday.id,
                        name: holiday.name,
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {holidays.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="text-center text-slate-500 dark:text-slate-400 py-8"
                >
                  {t('holidays.table.empty')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={t('holidays.modal.add_title')}
      >
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="space-y-2">
            <label className={LABEL_CLASS}>{t('holidays.modal.name')}</label>
            <input
              type="text"
              className={INPUT_CLASS}
              value={newHolidayName}
              onChange={(e) => setNewHolidayName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <label className={LABEL_CLASS}>{t('holidays.modal.date')}</label>
            <input
              type="date"
              className={INPUT_CLASS}
              value={newHolidayDate}
              onChange={(e) => setNewHolidayDate(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowAddModal(false)}
            >
              {t('holidays.modal.cancel')}
            </Button>
            <Button type="submit">{t('holidays.modal.save')}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={deleteConfirm.open}
        onClose={() =>
          setDeleteConfirm({ open: false, id: null, name: '' })
        }
        onConfirm={() => {
          if (deleteConfirm.id !== null) {
            handleDelete(deleteConfirm.id);
          }
        }}
        title={t('common.confirm_delete')}
        message={t('messages.delete_holiday_confirm', {
          name: deleteConfirm.name,
        })}
        confirmText={t('common.delete')}
        cancelText={t('holidays.modal.cancel')}
      />
    </div>
  );
}
