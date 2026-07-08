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
import { Plus, Edit2, Trash2, Layers } from 'lucide-react';

interface Department {
  id: number;
  company_id: number;
  name: string;
  created_at: string;
  employee_count?: number;
}

interface Props {
  companyId: number;
}

const LABEL_CLASS = 'text-sm font-medium text-slate-700 dark:text-slate-300';
const INPUT_CLASS =
  'flex h-9 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-600 dark:text-white';

export default function DepartmentView({ companyId }: Props) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [items, setItems] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [name, setName] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id: number | null; name: string }>({ open: false, id: null, name: '' });

  useEffect(() => { fetchData(); }, []);

  useEffect(() => {
    const channel = supabase
      .channel('departments-' + companyId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'departments' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [companyId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('departments')
        .select('*')
        .eq('company_id', companyId)
        .order('id', { ascending: true });
      if (error) throw error;

      const { data: users } = await supabase
        .from('users')
        .select('department_id')
        .eq('company_id', companyId);

      const counts: Record<number, number> = {};
      (users || []).forEach((u: any) => {
        if (u.department_id) counts[u.department_id] = (counts[u.department_id] || 0) + 1;
      });

      setItems((data || []).map(d => ({ ...d, employee_count: counts[d.id] || 0 })));
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        const { error } = await supabase.from('departments').update({ name }).eq('id', editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('departments').insert({ name, company_id: companyId });
        if (error) throw error;
      }
      toast(t('messages.updated'), 'success');
      setShowAdd(false);
      setEditing(null);
      setName('');
      fetchData();
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const { error } = await supabase.from('departments').delete().eq('id', id);
      if (error) throw error;
      toast(t('messages.updated'), 'success');
      fetchData();
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  const startEdit = (d: Department) => {
    setEditing(d);
    setName(d.name);
    setShowAdd(true);
  };

  const closeModal = () => {
    setShowAdd(false);
    setEditing(null);
    setName('');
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
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('departments.title')}</h2>
        <Button onClick={() => setShowAdd(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          {t('departments.add_button')}
        </Button>
      </div>

      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent bg-slate-50/50 dark:bg-slate-900/50">
              <TableHead>{t('departments.table.id')}</TableHead>
              <TableHead>{t('departments.table.name')}</TableHead>
              <TableHead>{t('departments.table.employee_count')}</TableHead>
              <TableHead className="text-right">{t('departments.table.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map(d => (
              <TableRow key={d.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                <TableCell className="text-slate-500 dark:text-slate-400">#{d.id}</TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                    <Layers className="h-4 w-4 text-indigo-500" />
                    {d.name}
                  </span>
                </TableCell>
                <TableCell className="text-slate-700 dark:text-slate-300">{d.employee_count || 0}</TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400" onClick={() => startEdit(d)}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400" onClick={() => setDeleteConfirm({ open: true, id: d.id, name: d.name })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-slate-500 dark:text-slate-400 py-8">{t('departments.table.empty')}</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Modal isOpen={showAdd} onClose={closeModal} title={editing ? t('departments.modal.edit_title') : t('departments.modal.add_title')}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className={LABEL_CLASS}>{t('departments.modal.name')}</label>
            <input className={INPUT_CLASS} value={name} onChange={e => setName(e.target.value)} required autoFocus />
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="ghost" onClick={closeModal}>{t('departments.modal.cancel')}</Button>
            <Button type="submit">{t('departments.modal.save')}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={deleteConfirm.open}
        onClose={() => setDeleteConfirm({ open: false, id: null, name: '' })}
        onConfirm={() => deleteConfirm.id != null && handleDelete(deleteConfirm.id)}
        title={t('common.confirm_delete')}
        message={`${deleteConfirm.name} ?`}
        confirmText={t('common.delete')}
        cancelText={t('departments.modal.cancel')}
      />
    </div>
  );
}
