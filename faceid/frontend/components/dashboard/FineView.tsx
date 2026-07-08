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
import { Plus, Edit2, Trash2, Eye, UserPlus } from 'lucide-react';

interface Fine {
  id: number;
  company_id: number;
  name: string;
  status: 'active' | 'inactive';
  late_arrival: boolean;
  late_arrival_amount: number;
  no_show: boolean;
  no_show_amount: number;
  missing_day: boolean;
  missing_day_amount: number;
  early_leave: boolean;
  early_leave_amount: number;
  updated_at: string;
  created_at: string;
}

interface Props {
  companyId: number;
  companyName?: string;
}

const LABEL_CLASS = 'text-sm font-medium text-slate-700 dark:text-slate-300';
const INPUT_CLASS =
  'flex h-9 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-600 dark:text-white';

const TYPE_COLORS = {
  late_arrival: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-900/20 dark:text-red-400',
  no_show: 'bg-pink-50 text-pink-700 ring-pink-600/20 dark:bg-pink-900/20 dark:text-pink-400',
  missing_day: 'bg-purple-50 text-purple-700 ring-purple-600/20 dark:bg-purple-900/20 dark:text-purple-400',
  early_leave: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-900/20 dark:text-amber-400',
};

export default function FineView({ companyId, companyName }: Props) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [items, setItems] = useState<Fine[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<Fine | null>(null);
  const [showAssigned, setShowAssigned] = useState(false);
  const [assignedFines, setAssignedFines] = useState<any[]>([]);
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id: number | null; name: string }>({ open: false, id: null, name: '' });

  // Assign-fine modal state
  const [showAssign, setShowAssign] = useState(false);
  const [workers, setWorkers] = useState<{ id: number; full_name: string }[]>([]);
  const [assignForm, setAssignForm] = useState<{
    user_id: number | '';
    fine_id: number | '';
    fine_type: 'late_arrival' | 'no_show' | 'missing_day' | 'early_leave' | '';
    amount: number;
    reason: string;
    charged_date: string;
  }>({
    user_id: '',
    fine_id: '',
    fine_type: '',
    amount: 0,
    reason: '',
    charged_date: new Date().toISOString().slice(0, 10),
  });

  const [form, setForm] = useState({
    name: '',
    status: 'active' as 'active' | 'inactive',
    late_arrival: false,
    late_arrival_amount: 0,
    no_show: false,
    no_show_amount: 0,
    missing_day: false,
    missing_day_amount: 0,
    early_leave: false,
    early_leave_amount: 0,
  });

  useEffect(() => { fetchData(); fetchWorkers(); }, []);

  // Real-time subscription
  useEffect(() => {
    const channel = supabase
      .channel('fines-' + companyId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fines' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fine_charges' }, () => { if (showAssigned) fetchAssigned(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [companyId, showAssigned]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('fines')
        .select('*')
        .eq('company_id', companyId)
        .order('id', { ascending: true });
      if (error) throw error;
      setItems(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchWorkers = async () => {
    const { data } = await supabase
      .from('users')
      .select('id, full_name')
      .eq('company_id', companyId)
      .eq('role', 'worker');
    setWorkers(data || []);
  };

  const onSelectTemplate = (fineId: string) => {
    const id = fineId ? Number(fineId) : '';
    const tpl = items.find(x => x.id === id);
    // Auto-fill amount from template based on selected type
    let amt = 0;
    if (tpl && assignForm.fine_type) {
      const key = `${assignForm.fine_type}_amount` as keyof Fine;
      amt = Number((tpl as any)[key]) || 0;
    }
    setAssignForm({ ...assignForm, fine_id: id, amount: amt || assignForm.amount });
  };

  const onSelectType = (typ: typeof assignForm.fine_type) => {
    let amt = assignForm.amount;
    if (assignForm.fine_id && typ) {
      const tpl = items.find(x => x.id === Number(assignForm.fine_id));
      if (tpl) amt = Number((tpl as any)[`${typ}_amount`]) || 0;
    }
    setAssignForm({ ...assignForm, fine_type: typ, amount: amt });
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.user_id || !assignForm.fine_type) return;
    try {
      const { error } = await supabase.from('fine_charges').insert({
        company_id: companyId,
        user_id: Number(assignForm.user_id),
        fine_id: assignForm.fine_id ? Number(assignForm.fine_id) : null,
        fine_type: assignForm.fine_type,
        amount: assignForm.amount,
        reason: assignForm.reason || null,
        charged_date: assignForm.charged_date,
      });
      if (error) throw error;
      toast(t('messages.updated'), 'success');
      setShowAssign(false);
      setAssignForm({
        user_id: '', fine_id: '', fine_type: '', amount: 0,
        reason: '', charged_date: new Date().toISOString().slice(0, 10),
      });
      if (showAssigned) fetchAssigned();
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  const fetchAssigned = async () => {
    const { data } = await supabase
      .from('fine_charges')
      .select('*, users(full_name)')
      .eq('company_id', companyId)
      .order('charged_date', { ascending: false })
      .limit(100);
    setAssignedFines(data || []);
  };

  const resetForm = () => {
    setForm({
      name: '', status: 'active',
      late_arrival: false, late_arrival_amount: 0,
      no_show: false, no_show_amount: 0,
      missing_day: false, missing_day_amount: 0,
      early_leave: false, early_leave_amount: 0,
    });
  };

  const closeModal = () => {
    setShowAdd(false);
    setEditing(null);
    resetForm();
  };

  const startEdit = (f: Fine) => {
    setEditing(f);
    setForm({
      name: f.name,
      status: f.status,
      late_arrival: f.late_arrival,
      late_arrival_amount: Number(f.late_arrival_amount) || 0,
      no_show: f.no_show,
      no_show_amount: Number(f.no_show_amount) || 0,
      missing_day: f.missing_day,
      missing_day_amount: Number(f.missing_day_amount) || 0,
      early_leave: f.early_leave,
      early_leave_amount: Number(f.early_leave_amount) || 0,
    });
    setShowAdd(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...form, company_id: companyId, updated_at: new Date().toISOString() };
      if (editing) {
        const { error } = await supabase.from('fines').update(payload).eq('id', editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('fines').insert(payload);
        if (error) throw error;
      }
      toast(t('messages.updated'), 'success');
      closeModal();
      fetchData();
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const { error } = await supabase.from('fines').delete().eq('id', id);
      if (error) throw error;
      toast(t('messages.updated'), 'success');
      fetchData();
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  const typesOf = (f: Fine) => {
    const types: { key: keyof typeof TYPE_COLORS; label: string }[] = [];
    if (f.late_arrival) types.push({ key: 'late_arrival', label: t('fines.types.late_arrival') });
    if (f.no_show) types.push({ key: 'no_show', label: t('fines.types.no_show') });
    if (f.missing_day) types.push({ key: 'missing_day', label: t('fines.types.missing_day') });
    if (f.early_leave) types.push({ key: 'early_leave', label: t('fines.types.early_leave') });
    return types;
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
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('fines.title')}</h2>
        <div className="flex gap-2 flex-wrap">
          <Button variant="ghost" className="gap-2 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100" onClick={() => { fetchAssigned(); setShowAssigned(true); }}>
            <Eye className="h-4 w-4" />
            {t('fines.assigned_button')}
          </Button>
          <Button variant="ghost" className="gap-2 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 hover:bg-amber-100" onClick={() => setShowAssign(true)}>
            <UserPlus className="h-4 w-4" />
            {t('fines.assign_button')}
          </Button>
          <Button onClick={() => setShowAdd(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            {t('fines.add_button')}
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent bg-slate-50/50 dark:bg-slate-900/50">
              <TableHead>{t('fines.table.name')}</TableHead>
              <TableHead>{t('fines.table.status')}</TableHead>
              <TableHead>{t('fines.table.company')}</TableHead>
              <TableHead>{t('fines.table.types')}</TableHead>
              <TableHead>{t('fines.table.updated')}</TableHead>
              <TableHead className="text-right">{t('fines.table.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map(f => (
              <TableRow key={f.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                <TableCell className="font-semibold text-slate-900 dark:text-white">{f.name}</TableCell>
                <TableCell>
                  <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset ${
                    f.status === 'active'
                      ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-900/20 dark:text-emerald-400'
                      : 'bg-slate-100 text-slate-600 ring-slate-300 dark:bg-slate-800 dark:text-slate-400'
                  }`}>
                    {t(`fines.status.${f.status}`)}
                  </span>
                </TableCell>
                <TableCell className="text-slate-500 dark:text-slate-400">{companyName || '—'}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {typesOf(f).map(typ => (
                      <span key={typ.key} className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TYPE_COLORS[typ.key]}`}>
                        {typ.label}
                      </span>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-slate-500 dark:text-slate-400 text-sm">
                  {new Date(f.updated_at).toLocaleDateString()}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400" onClick={() => startEdit(f)}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400" onClick={() => setDeleteConfirm({ open: true, id: f.id, name: f.name })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-slate-500 dark:text-slate-400 py-8">{t('fines.table.empty')}</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Modal isOpen={showAdd} onClose={closeModal} title={editing ? t('fines.modal.edit_title') : t('fines.modal.add_title')}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className={LABEL_CLASS}>{t('fines.modal.name')}</label>
              <input className={INPUT_CLASS} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <label className={LABEL_CLASS}>{t('fines.table.status')}</label>
              <select className={INPUT_CLASS} value={form.status} onChange={e => setForm({ ...form, status: e.target.value as any })}>
                <option value="active">{t('fines.status.active')}</option>
                <option value="inactive">{t('fines.status.inactive')}</option>
              </select>
            </div>
          </div>

          <div className="pt-2">
            <p className={LABEL_CLASS + ' mb-2'}>{t('fines.modal.active_types')}</p>
            <div className="space-y-2">
              {([
                ['late_arrival', 'late_arrival_amount', t('fines.types.late_arrival')],
                ['no_show', 'no_show_amount', t('fines.types.no_show')],
                ['missing_day', 'missing_day_amount', t('fines.types.missing_day')],
                ['early_leave', 'early_leave_amount', t('fines.types.early_leave')],
              ] as const).map(([flag, amountKey, label]) => (
                <div key={flag} className="flex items-center gap-3">
                  <label className="flex items-center gap-2 flex-1 text-sm dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={(form as any)[flag]}
                      onChange={e => setForm({ ...form, [flag]: e.target.checked } as any)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                    />
                    {label}
                  </label>
                  <input
                    type="number"
                    className={INPUT_CLASS + ' w-32'}
                    value={(form as any)[amountKey]}
                    onChange={e => setForm({ ...form, [amountKey]: parseFloat(e.target.value) || 0 } as any)}
                    disabled={!(form as any)[flag]}
                    placeholder="0"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="ghost" onClick={closeModal}>{t('fines.modal.cancel')}</Button>
            <Button type="submit">{t('fines.modal.save')}</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={showAssigned} onClose={() => setShowAssigned(false)} title={t('fines.assigned_button')}>
        <div className="max-h-96 overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('activity.table.employee')}</TableHead>
                <TableHead>{t('fines.types.late_arrival').split(' ')[0]}</TableHead>
                <TableHead>{t('payments.modal.amount')}</TableHead>
                <TableHead>{t('attendance.table.time')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignedFines.map(a => (
                <TableRow key={a.id}>
                  <TableCell>{a.users?.full_name || a.user_id}</TableCell>
                  <TableCell>{a.fine_type ? t(`fines.types.${a.fine_type}`) : '—'}</TableCell>
                  <TableCell>{Number(a.amount).toLocaleString()}</TableCell>
                  <TableCell className="text-sm text-slate-500">{a.charged_date}</TableCell>
                </TableRow>
              ))}
              {assignedFines.length === 0 && (
                <TableRow><TableCell colSpan={4} className="text-center py-4 text-slate-500">{t('common.no_data')}</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Modal>

      <Modal isOpen={showAssign} onClose={() => setShowAssign(false)} title={t('fines.assign_button')}>
        <form onSubmit={handleAssign} className="space-y-4">
          <div className="space-y-2">
            <label className={LABEL_CLASS}>{t('activity.table.employee')}</label>
            <select
              className={INPUT_CLASS}
              required
              value={assignForm.user_id}
              onChange={e => setAssignForm({ ...assignForm, user_id: e.target.value ? Number(e.target.value) : '' })}
            >
              <option value="">{t('common.select')}</option>
              {workers.map(w => <option key={w.id} value={w.id}>{w.full_name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className={LABEL_CLASS}>{t('fines.modal.name')}</label>
              <select
                className={INPUT_CLASS}
                value={assignForm.fine_id}
                onChange={e => onSelectTemplate(e.target.value)}
              >
                <option value="">—</option>
                {items.filter(x => x.status === 'active').map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className={LABEL_CLASS}>{t('fines.table.types')}</label>
              <select
                className={INPUT_CLASS}
                required
                value={assignForm.fine_type}
                onChange={e => onSelectType(e.target.value as any)}
              >
                <option value="">—</option>
                <option value="late_arrival">{t('fines.types.late_arrival')}</option>
                <option value="no_show">{t('fines.types.no_show')}</option>
                <option value="missing_day">{t('fines.types.missing_day')}</option>
                <option value="early_leave">{t('fines.types.early_leave')}</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className={LABEL_CLASS}>{t('payments.modal.amount')}</label>
              <input
                type="number"
                className={INPUT_CLASS}
                required
                value={assignForm.amount}
                onChange={e => setAssignForm({ ...assignForm, amount: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div className="space-y-2">
              <label className={LABEL_CLASS}>{t('attendance.table.time')}</label>
              <input
                type="date"
                className={INPUT_CLASS}
                required
                value={assignForm.charged_date}
                onChange={e => setAssignForm({ ...assignForm, charged_date: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className={LABEL_CLASS}>{t('payments.modal.note')}</label>
            <input
              className={INPUT_CLASS}
              value={assignForm.reason}
              onChange={e => setAssignForm({ ...assignForm, reason: e.target.value })}
              placeholder=""
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowAssign(false)}>{t('fines.modal.cancel')}</Button>
            <Button type="submit">{t('fines.modal.save')}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={deleteConfirm.open}
        onClose={() => setDeleteConfirm({ open: false, id: null, name: '' })}
        onConfirm={() => deleteConfirm.id != null && handleDelete(deleteConfirm.id)}
        title={t('common.confirm_delete')}
        message={t('messages.delete_generic', { name: deleteConfirm.name })}
        confirmText={t('common.delete')}
        cancelText={t('fines.modal.cancel')}
      />
    </div>
  );
}
