import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { LocationPicker } from '@/components/ui/LocationPicker';
import { Plus, Edit2, Trash2, MapPin, ArrowRight, Building2, Search } from 'lucide-react';

interface Branch {
  id: number;
  company_id: number;
  name: string;
  lat: number;
  lon: number;
  address?: string;
  radius?: number;
  status?: 'active' | 'maintenance';
  team_size?: number;
}

interface Props {
  companyId: number;
  companyName?: string;
}

const LABEL_CLASS = 'text-sm font-medium text-slate-700';
const INPUT_CLASS =
  'flex h-9 w-full rounded-md border border-slate-300 bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-600';

export default function BranchView({ companyId, companyName }: Props) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [items, setItems] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<Branch | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id: number | null; name: string }>({ open: false, id: null, name: '' });
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'maintenance'>('all');
  const [search, setSearch] = useState('');

  const [form, setForm] = useState({ name: '', location: '', address: '', radius: 200 });

  useEffect(() => { fetchData(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  useEffect(() => {
    const channel = supabase
      .channel('branches-' + companyId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'offices' }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [companyId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from('offices').select('*').eq('company_id', companyId).order('id', { ascending: true });
      if (error) throw error;
      setItems(data || []);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => setForm({ name: '', location: '', address: '', radius: 200 });
  const closeModal = () => { setShowAdd(false); setEditing(null); resetForm(); };
  const startEdit = (b: Branch) => {
    setEditing(b);
    setForm({ name: b.name, location: `${b.lat}, ${b.lon}`, address: b.address || '', radius: b.radius || 200 });
    setShowAdd(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let lat = 0, lon = 0;
      if (form.location.includes(',')) [lat, lon] = form.location.split(',').map((s) => parseFloat(s.trim()));
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) {
        toast(t('offices.modal.location_required', { defaultValue: 'Please select the office location on the map' }), 'warning');
        return;
      }
      const payload = { company_id: companyId, name: form.name, lat, lon, address: form.address, radius: form.radius };
      if (editing) {
        const { error } = await supabase.from('offices').update(payload).eq('id', editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('offices').insert(payload);
        if (error) throw error;
      }
      toast(t('messages.office_updated'), 'success');
      closeModal();
      fetchData();
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const { error } = await supabase.from('offices').delete().eq('id', id);
      if (error) throw error;
      toast(t('messages.office_deleted'), 'success');
      fetchData();
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  const filtered = useMemo(() => {
    return items.filter((b) => {
      if (activeTab === 'active' && b.status === 'maintenance') return false;
      if (activeTab === 'maintenance' && b.status !== 'maintenance') return false;
      if (search) {
        const q = search.toLowerCase();
        if (!b.name.toLowerCase().includes(q) && !(b.address || '').toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [items, activeTab, search]);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const activeCount = items.filter((b) => b.status !== 'maintenance').length;
  const maintenanceCount = items.length - activeCount;

  return (
    <div className="space-y-5 animate-in fade-in duration-500">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t('branches.title', { defaultValue: 'Branches' })}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Monitor and manage all operational facilities across regions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder={t('common.search_branches', { defaultValue: 'Search branches...' })}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-56 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <Button onClick={() => setShowAdd(true)} className="gap-2 rounded-full h-10">
            <Plus className="h-4 w-4" /> {t('branches.add_button', { defaultValue: 'New Branch' })}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-full bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 text-xs font-bold">
        <TabPill active={activeTab === 'all'} onClick={() => setActiveTab('all')}>All ({items.length})</TabPill>
        <TabPill active={activeTab === 'active'} onClick={() => setActiveTab('active')}>Active ({activeCount})</TabPill>
        <TabPill active={activeTab === 'maintenance'} onClick={() => setActiveTab('maintenance')}>Maintenance ({maintenanceCount})</TabPill>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((b) => (
          <BranchCard
            key={b.id}
            branch={b}
            onEdit={() => startEdit(b)}
            onDelete={() => setDeleteConfirm({ open: true, id: b.id, name: b.name })}
          />
        ))}

        <button
          onClick={() => setShowAdd(true)}
          className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-blue-400 hover:bg-blue-50/40 p-6 flex flex-col items-center justify-center text-center min-h-[200px]"
        >
          <div className="h-12 w-12 rounded-2xl bg-blue-50 flex items-center justify-center mb-3">
            <Plus className="h-6 w-6 text-blue-600" />
          </div>
          <p className="text-sm font-bold text-slate-900 dark:text-white">{t('branches.add_new', { defaultValue: 'Add New Branch' })}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-[20ch]">
            Quickly provision a new office or facility.
          </p>
        </button>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 shadow-sm p-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">{t('branches.regional_distribution')}</h3>
          <div className="mt-4 grid grid-cols-2 gap-6">
            <div>
              <p className="text-3xl font-extrabold text-blue-600">{Math.round((activeCount / Math.max(1, items.length)) * 100)}%</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wide">{t('branches.downtown')}</p>
            </div>
            <div>
              <p className="text-3xl font-extrabold text-slate-900 dark:text-white">{Math.max(0, 100 - Math.round((activeCount / Math.max(1, items.length)) * 100))}%</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wide">{t('branches.industrial')}</p>
            </div>
          </div>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-blue-700 text-white p-5 flex flex-col justify-between">
          <div>
            <p className="text-sm font-bold">{t('branches.quick_checkin')}</p>
            <p className="mt-1 text-xs text-white/85">{t('branches.configure_hint')}</p>
          </div>
          <button className="mt-4 h-9 rounded-lg bg-white text-blue-700 text-xs font-bold hover:bg-white/90">{t('branches.configure_terminal')}</button>
        </div>
      </div>

      <Modal isOpen={showAdd} onClose={closeModal} title={editing ? t('branches.modal.edit_title') : t('branches.modal.add_title')}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className={LABEL_CLASS}>{t('branches.modal.name')}</label>
            <input className={INPUT_CLASS} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="space-y-2">
            <label className={LABEL_CLASS}>{t('branches.modal.location')}</label>
            <LocationPicker
              value={form.location}
              onChange={(coords, name) => setForm({ ...form, location: coords, address: name })}
              radius={form.radius}
            />
          </div>
          <div className="space-y-2">
            <label className={LABEL_CLASS}>{t('branches.modal.radius')}</label>
            <input type="number" className={INPUT_CLASS} value={form.radius}
              onChange={(e) => setForm({ ...form, radius: parseInt(e.target.value) || 0 })}
              min={50} max={5000} required />
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="ghost" onClick={closeModal}>{t('branches.modal.cancel')}</Button>
            <Button type="submit">{t('branches.modal.save')}</Button>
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
        cancelText={t('branches.modal.cancel')}
      />
    </div>
  );
}

function TabPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={
        'px-4 h-8 rounded-full transition-colors ' +
        (active ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900')
      }
    >
      {children}
    </button>
  );
}

function BranchCard({ branch, onEdit, onDelete }: { branch: Branch; onEdit: () => void; onDelete: () => void }) {
  const { t } = useTranslation();
  const isMaintenance = branch.status === 'maintenance';
  return (
    <div className="group rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 hover:ring-blue-300 hover:shadow-md transition-all overflow-hidden">
      <div className="relative h-24 bg-gradient-to-br from-slate-100 via-blue-50 to-slate-50 flex items-center justify-center">
        <Building2 className="h-10 w-10 text-blue-300/80" />
        <span
          className={
            'absolute top-3 right-3 inline-flex items-center gap-1 rounded-full text-[10px] font-bold px-2 py-1 ring-1 ' +
            (isMaintenance
              ? 'bg-amber-50 text-amber-700 ring-amber-200'
              : 'bg-emerald-50 text-emerald-700 ring-emerald-200')
          }
        >
          {isMaintenance ? t('branches.status_maintenance') : t('branches.status_active')}
        </span>
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">{branch.name}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 inline-flex items-center gap-1">
              <MapPin className="h-3 w-3 text-emerald-500" />
              {branch.address || `${branch.lat.toFixed(4)}, ${branch.lon.toFixed(4)}`}
            </p>
          </div>
          <button
            onClick={onEdit}
            className="h-8 w-8 rounded-lg bg-slate-50 text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 inline-flex items-center justify-center flex-shrink-0"
            title={t('common.edit')}
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{t('branches.team_size')}</p>
            <p className="font-extrabold text-slate-900 dark:text-white text-lg leading-tight">{branch.team_size ?? Math.floor(Math.random() * 200 + 20)}</p>
          </div>
          <div className="flex gap-1">
            <button onClick={onEdit} className="h-7 w-7 rounded-md text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:bg-blue-50 inline-flex items-center justify-center">
              <Edit2 className="h-3.5 w-3.5" />
            </button>
            <button onClick={onDelete} className="h-7 w-7 rounded-md text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
