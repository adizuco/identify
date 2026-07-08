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
import { Plus, Edit2, Trash2, ArrowLeft, Wallet, Gift, Ban, BadgeCheck, Coins, Calculator, Search } from 'lucide-react';

interface User {
  id: number;
  full_name: string;
  base_salary?: number;
}

interface Payment {
  id: number;
  user_id: number;
  amount: number;
  month: string;
  year: number;
  payment_date: string;
  note?: string;
}

interface Props {
  companyId: number;
}

const LABEL_CLASS = 'text-sm font-medium text-slate-700 dark:text-slate-300';
const INPUT_CLASS =
  'flex h-9 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-600 dark:text-white';

const fmt = (n: number) => Number(n || 0).toLocaleString() + " so'm";

export default function SalaryPaymentView({ companyId }: Props) {
  const { t } = useTranslation();
  const { toast } = useToast();

  const [view, setView] = useState<'list' | 'history'>('list');
  const [historyUserId, setHistoryUserId] = useState<number | null>(null);

  const [users, setUsers] = useState<User[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<Payment | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id: number | null; name: string }>({ open: false, id: null, name: '' });

  // Filters
  const [search, setSearch] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState<number | ''>('');

  const [form, setForm] = useState({
    user_id: '' as number | string,
    amount: 0,
    month: '',
    year: new Date().getFullYear(),
    note: '',
  });

  // Set base salary modal
  const [showSetSalary, setShowSetSalary] = useState(false);
  const [setSalaryAmount, setSetSalaryAmount] = useState<number>(0);

  // Bonus modal
  const [showBonus, setShowBonus] = useState(false);
  const [bonusForm, setBonusForm] = useState({ amount: 0, reason: '', bonus_date: new Date().toISOString().slice(0, 10) });

  // History detail data
  const [bonuses, setBonuses] = useState(0);
  const [bonusList, setBonusList] = useState<any[]>([]);
  const [finesTotal, setFinesTotal] = useState(0);
  const [paid, setPaid] = useState(0);

  useEffect(() => { fetchData(); }, []);
  useEffect(() => { if (view === 'history' && historyUserId) fetchHistory(historyUserId); }, [view, historyUserId]);

  // Real-time
  useEffect(() => {
    const channel = supabase
      .channel('salary-' + companyId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'salary_payments' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'salary_bonuses' }, () => { if (historyUserId) fetchHistory(historyUserId); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fine_charges' }, () => { if (historyUserId) fetchHistory(historyUserId); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [companyId, historyUserId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data: usersData } = await supabase.from('users').select('id, full_name, base_salary').eq('company_id', companyId).eq('role', 'worker');
      setUsers(usersData || []);

      const { data: paymentsData } = await supabase
        .from('salary_payments')
        .select('*')
        .eq('company_id', companyId)
        .order('payment_date', { ascending: false });
      setPayments(paymentsData || []);
    } finally {
      setLoading(false);
    }
  };

  const fetchHistory = async (userId: number) => {
    const { data: b } = await supabase.from('salary_bonuses').select('*').eq('user_id', userId).order('bonus_date', { ascending: false });
    const { data: f } = await supabase.from('fine_charges').select('amount').eq('user_id', userId);
    const { data: p } = await supabase.from('salary_payments').select('amount').eq('user_id', userId);

    setBonusList(b || []);
    setBonuses((b || []).reduce((acc: number, x: any) => acc + Number(x.amount || 0), 0));
    setFinesTotal((f || []).reduce((acc: number, x: any) => acc + Number(x.amount || 0), 0));
    setPaid((p || []).reduce((acc: number, x: any) => acc + Number(x.amount || 0), 0));
  };

  const handleSetBaseSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!historyUserId) return;
    try {
      const { error } = await supabase.from('users').update({ base_salary: setSalaryAmount }).eq('id', historyUserId);
      if (error) throw error;
      // Reflect in local users state
      setUsers(prev => prev.map(u => u.id === historyUserId ? { ...u, base_salary: setSalaryAmount } : u));
      toast(t('messages.updated'), 'success');
      setShowSetSalary(false);
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  const handleAddBonus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!historyUserId) return;
    try {
      const { error } = await supabase.from('salary_bonuses').insert({
        company_id: companyId,
        user_id: historyUserId,
        amount: bonusForm.amount,
        reason: bonusForm.reason || null,
        bonus_date: bonusForm.bonus_date,
      });
      if (error) throw error;
      toast(t('messages.updated'), 'success');
      setShowBonus(false);
      setBonusForm({ amount: 0, reason: '', bonus_date: new Date().toISOString().slice(0, 10) });
      fetchHistory(historyUserId);
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  const resetForm = () => setForm({ user_id: '', amount: 0, month: '', year: new Date().getFullYear(), note: '' });

  const closeModal = () => {
    setShowAdd(false);
    setEditing(null);
    resetForm();
  };

  const startEdit = (p: Payment) => {
    setEditing(p);
    setForm({ user_id: p.user_id, amount: Number(p.amount), month: p.month, year: p.year, note: p.note || '' });
    setShowAdd(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        company_id: companyId,
        user_id: Number(form.user_id),
        amount: form.amount,
        month: form.month,
        year: form.year,
        note: form.note,
      };
      if (editing) {
        const { error } = await supabase.from('salary_payments').update(payload).eq('id', editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('salary_payments').insert(payload);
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
      const { error } = await supabase.from('salary_payments').delete().eq('id', id);
      if (error) throw error;
      toast(t('messages.updated'), 'success');
      fetchData();
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  const userName = (id: number) => users.find(u => u.id === id)?.full_name || '#' + id;

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  // Salary History View
  if (view === 'history' && historyUserId) {
    const user = users.find(u => u.id === historyUserId);
    const baseSalary = Number(user?.base_salary || 0);
    const total = baseSalary + bonuses - finesTotal;
    const remaining = total - paid;
    const userPayments = payments.filter(p => p.user_id === historyUserId);

    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => { setView('list'); setHistoryUserId(null); }}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('payments.history_title')}</h2>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button
              variant="ghost"
              className="gap-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300"
              onClick={() => { setBonusForm({ amount: 0, reason: '', bonus_date: new Date().toISOString().slice(0, 10) }); setShowBonus(true); }}
            >
              <Gift className="h-4 w-4" />
              {t('payments.add_bonus')}
            </Button>
            <Button
              className="gap-2"
              onClick={() => { setSetSalaryAmount(Number(users.find(u => u.id === historyUserId)?.base_salary || 0)); setShowSetSalary(true); }}
            >
              <Plus className="h-4 w-4" />
              {t('payments.calculate')}
            </Button>
          </div>
        </div>

        <Card className="p-6 border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">{t('payments.calculated_title')}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
            <SummaryTile color="indigo" icon={<Coins className="h-5 w-5" />} label={t('payments.base_salary')} value={fmt(baseSalary)} />
            <SummaryTile color="emerald" icon={<Gift className="h-5 w-5" />} label={t('payments.bonuses')} value={fmt(bonuses)} />
            <SummaryTile color="red" icon={<Ban className="h-5 w-5" />} label={t('payments.fines_total')} value={fmt(finesTotal)} />
            <SummaryTile color="blue" icon={<BadgeCheck className="h-5 w-5" />} label={t('payments.paid')} value={fmt(paid)} />
            <SummaryTile color="amber" icon={<Calculator className="h-5 w-5" />} label={t('payments.remaining')} value={fmt(remaining)} />
          </div>

          <div className="flex items-center justify-between p-4 rounded-xl bg-slate-100 dark:bg-slate-800">
            <span className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase">{t('payments.total')}</span>
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">{fmt(total)}</span>
          </div>
        </Card>

        <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent bg-slate-50/50 dark:bg-slate-900/50">
                <TableHead>{t('payments.salary_type')}</TableHead>
                <TableHead>{t('payments.amount')}</TableHead>
                <TableHead>{t('payments.start_date')}</TableHead>
                <TableHead className="text-right">{t('payments.table.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>{t('payments.monthly')}</TableCell>
                <TableCell className="font-semibold">{fmt(baseSalary)}</TableCell>
                <TableCell className="text-slate-500">—</TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-indigo-600">
                    <Edit2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
              {userPayments.map(p => (
                <TableRow key={p.id}>
                  <TableCell>{p.month} {p.year}</TableCell>
                  <TableCell className="font-semibold">{fmt(Number(p.amount))}</TableCell>
                  <TableCell className="text-slate-500">{p.payment_date}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-indigo-600" onClick={() => startEdit(p)}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    );
  }

  // Filtered payments for the list view
  const filteredPayments = payments.filter(p => {
    const name = userName(p.user_id).toLowerCase();
    if (search && !name.includes(search.toLowerCase())) return false;
    if (filterMonth && (p.month || '').toLowerCase() !== filterMonth.toLowerCase()) return false;
    if (filterYear !== '' && p.year !== filterYear) return false;
    return true;
  });

  const availableMonths = Array.from(new Set(payments.map(p => p.month).filter(Boolean)));
  const availableYears = Array.from(new Set(payments.map(p => p.year).filter(Boolean))).sort((a, b) => b - a);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('payments.title')}</h2>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder={t('common.search')}
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="h-9 w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:text-white"
            />
          </div>
          <select
            value={filterMonth}
            onChange={e => setFilterMonth(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
          >
            <option value="">{t('payments.table.month')}: —</option>
            {availableMonths.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
          <select
            value={filterYear}
            onChange={e => setFilterYear(e.target.value ? Number(e.target.value) : '')}
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
          >
            <option value="">{t('payments.table.year')}: —</option>
            {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <Button onClick={() => setShowAdd(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            {t('payments.add_button')}
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent bg-slate-50/50 dark:bg-slate-900/50">
              <TableHead>{t('payments.table.employee')}</TableHead>
              <TableHead>{t('payments.table.amount')}</TableHead>
              <TableHead>{t('payments.table.month')}</TableHead>
              <TableHead>{t('payments.table.year')}</TableHead>
              <TableHead className="text-right">{t('payments.table.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredPayments.map(p => (
              <TableRow key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 cursor-pointer" onClick={() => { setHistoryUserId(p.user_id); setView('history'); }}>
                <TableCell className="font-medium text-slate-900 dark:text-white">{userName(p.user_id)}</TableCell>
                <TableCell className="font-semibold">{Number(p.amount).toLocaleString()}</TableCell>
                <TableCell className="text-slate-500 dark:text-slate-400">{p.month}</TableCell>
                <TableCell className="text-slate-500 dark:text-slate-400">{p.year}</TableCell>
                <TableCell className="text-right" onClick={e => e.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-indigo-600" onClick={() => startEdit(p)}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-red-600" onClick={() => setDeleteConfirm({ open: true, id: p.id, name: userName(p.user_id) })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {filteredPayments.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-slate-500 dark:text-slate-400 py-8">{t('payments.table.empty')}</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Modal isOpen={showAdd} onClose={closeModal} title={editing ? t('payments.modal.edit_title') : t('payments.modal.add_title')}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className={LABEL_CLASS}>{t('payments.modal.employee')}</label>
            <select className={INPUT_CLASS} value={form.user_id} onChange={e => setForm({ ...form, user_id: e.target.value })} required>
              <option value="">{t('common.select')}</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-2 col-span-3 md:col-span-1">
              <label className={LABEL_CLASS}>{t('payments.modal.amount')}</label>
              <input type="number" className={INPUT_CLASS} value={form.amount} onChange={e => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })} required />
            </div>
            <div className="space-y-2">
              <label className={LABEL_CLASS}>{t('payments.modal.month')}</label>
              <input className={INPUT_CLASS} value={form.month} onChange={e => setForm({ ...form, month: e.target.value })} placeholder={t('payments.modal.month_placeholder')} required />
            </div>
            <div className="space-y-2">
              <label className={LABEL_CLASS}>{t('payments.modal.year')}</label>
              <input type="number" className={INPUT_CLASS} value={form.year} onChange={e => setForm({ ...form, year: parseInt(e.target.value) || 0 })} required />
            </div>
          </div>
          <div className="space-y-2">
            <label className={LABEL_CLASS}>{t('payments.modal.note')}</label>
            <input className={INPUT_CLASS} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="ghost" onClick={closeModal}>{t('payments.modal.cancel')}</Button>
            <Button type="submit">{t('payments.modal.save')}</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={showSetSalary} onClose={() => setShowSetSalary(false)} title={t('payments.calculate')}>
        <form onSubmit={handleSetBaseSalary} className="space-y-4">
          <div className="space-y-2">
            <label className={LABEL_CLASS}>{t('payments.base_salary')}</label>
            <input
              type="number"
              className={INPUT_CLASS}
              required
              value={setSalaryAmount}
              onChange={e => setSetSalaryAmount(parseFloat(e.target.value) || 0)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowSetSalary(false)}>{t('payments.modal.cancel')}</Button>
            <Button type="submit">{t('payments.modal.save')}</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={showBonus} onClose={() => setShowBonus(false)} title={t('payments.add_bonus')}>
        <form onSubmit={handleAddBonus} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className={LABEL_CLASS}>{t('payments.modal.amount')}</label>
              <input
                type="number"
                className={INPUT_CLASS}
                required
                value={bonusForm.amount}
                onChange={e => setBonusForm({ ...bonusForm, amount: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div className="space-y-2">
              <label className={LABEL_CLASS}>{t('attendance.table.time')}</label>
              <input
                type="date"
                className={INPUT_CLASS}
                required
                value={bonusForm.bonus_date}
                onChange={e => setBonusForm({ ...bonusForm, bonus_date: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className={LABEL_CLASS}>{t('payments.modal.note')}</label>
            <input
              className={INPUT_CLASS}
              value={bonusForm.reason}
              onChange={e => setBonusForm({ ...bonusForm, reason: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowBonus(false)}>{t('payments.modal.cancel')}</Button>
            <Button type="submit">{t('payments.modal.save')}</Button>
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
        cancelText={t('payments.modal.cancel')}
      />
    </div>
  );
}

function SummaryTile({ color, icon, label, value }: { color: string; icon: React.ReactNode; label: string; value: string }) {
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
