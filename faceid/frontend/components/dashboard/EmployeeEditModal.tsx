import React, { useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { X, Check, Search, ChevronDown, Camera } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';

interface User {
  id: number;
  full_name: string;
  phone_number: string;
  role: string;
  company_id: number;
  position_id?: number | null;
  department_id?: number | null;
  base_salary?: number;
}

interface Branch { id: number; name: string; }
interface Department { id: number; name: string; }
interface Position { id: number; name: string; }
interface Schedule { id: number; name?: string; user_id?: number; start_time: string; end_time: string; }

interface Props {
  open: boolean;
  user: User | null;
  companyId: number;
  onClose: () => void;
  onSaved: () => void;
}

const LABEL_CLASS = 'text-sm font-medium text-slate-700 dark:text-slate-300';
const INPUT_CLASS =
  'flex h-10 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-600 dark:text-white';

const COUNTRY_CODES = [
  { code: '+998', flag: '🇺🇿' },
  { code: '+7', flag: '🇷🇺' },
  { code: '+1', flag: '🇺🇸' },
  { code: '+44', flag: '🇬🇧' },
  { code: '+90', flag: '🇹🇷' },
];

export default function EmployeeEditModal({ open, user, companyId, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const { toast } = useToast();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [countryCode, setCountryCode] = useState('+998');
  const [phone, setPhone] = useState('');
  const [positionId, setPositionId] = useState<number | ''>('');
  const [departmentId, setDepartmentId] = useState<number | ''>('');
  const [selectedBranches, setSelectedBranches] = useState<number[]>([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState<number | ''>('');
  const [baseSalary, setBaseSalary] = useState<number>(0);

  const [branches, setBranches] = useState<Branch[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [branchPickerOpen, setBranchPickerOpen] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    fetchRefs();
  }, [open]);

  useEffect(() => {
    if (!user) {
      reset();
      return;
    }
    const parts = (user.full_name || '').split(' ');
    setFirstName(parts[0] || '');
    setLastName(parts.slice(1).join(' '));
    // Parse phone — strip whitespace, then leading country code
    const raw = (user.phone_number || '').replace(/\s+/g, '');
    const cc = COUNTRY_CODES.find(c => raw.startsWith(c.code));
    if (cc) {
      setCountryCode(cc.code);
      setPhone(raw.slice(cc.code.length));
    } else {
      setCountryCode('+998');
      setPhone(raw.replace(/^\+/, ''));
    }
    setPositionId(user.position_id || '');
    setDepartmentId(user.department_id || '');
    setBaseSalary(Number(user.base_salary || 0));
    setPhotoFile(null);
    setPhotoPreview(null);
    loadUserExtras(user.id);
  }, [user, open]);

  const reset = () => {
    setFirstName(''); setLastName(''); setCountryCode('+998'); setPhone('');
    setPositionId(''); setDepartmentId(''); setSelectedBranches([]);
    setSelectedScheduleId(''); setBaseSalary(0); setScheduleSearch('');
    setPhotoFile(null); setPhotoPreview(null);
  };

  const onPickPhoto = (file: File | null) => {
    setPhotoFile(file);
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoPreview(file ? URL.createObjectURL(file) : null);
  };

  const fetchRefs = async () => {
    const [b, d, p, s] = await Promise.all([
      supabase.from('offices').select('id, name').eq('company_id', companyId),
      supabase.from('departments').select('id, name').eq('company_id', companyId),
      supabase.from('positions').select('id, name').eq('company_id', companyId),
      supabase.from('schedules').select('id, name, user_id, start_time, end_time').eq('company_id', companyId),
    ]);
    setBranches((b.data as Branch[]) || []);
    setDepartments((d.data as Department[]) || []);
    setPositions((p.data as Position[]) || []);
    setSchedules((s.data as Schedule[]) || []);
  };

  const loadUserExtras = async (userId: number) => {
    const { data: ub } = await supabase.from('user_branches').select('office_id').eq('user_id', userId);
    setSelectedBranches((ub || []).map((x: any) => x.office_id));

    const { data: sched } = await supabase.from('schedules').select('id').eq('user_id', userId).limit(1).maybeSingle();
    if (sched) setSelectedScheduleId(sched.id);
    else setSelectedScheduleId('');
  };

  const filteredSchedules = useMemo(() => {
    const q = scheduleSearch.toLowerCase();
    return schedules.filter(s => {
      const label = s.name || `${s.start_time?.slice(0, 5)} — ${s.end_time?.slice(0, 5)}`;
      return !q || label.toLowerCase().includes(q);
    });
  }, [schedules, scheduleSearch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const fullName = `${firstName} ${lastName}`.trim();
      // Normalize phone: strip non-digits from local part, no extra spaces
      const localDigits = phone.replace(/\D/g, '');
      const phoneNumber = `${countryCode}${localDigits}`;

      const fields = {
        full_name: fullName,
        phone_number: phoneNumber,
        position_id: positionId || null,
        department_id: departmentId || null,
        base_salary: baseSalary,
      };

      // Update an existing employee, or create a brand-new worker.
      let userId: number;
      if (user) {
        const { error } = await supabase.from('users').update(fields).eq('id', user.id);
        if (error) throw error;
        userId = user.id;
      } else {
        const { data: created, error } = await supabase.from('users')
          .insert({ ...fields, company_id: companyId, role: 'worker', password: '12345' })
          .select()
          .single();
        if (error) throw error;
        userId = created.id;
      }

      // Sync user_branches (offices)
      await supabase.from('user_branches').delete().eq('user_id', userId);
      if (selectedBranches.length) {
        await supabase.from('user_branches').insert(
          selectedBranches.map(office_id => ({ user_id: userId, office_id }))
        );
      }

      // Clear this user's existing schedule rows first, then assign chosen template (if any)
      await supabase.from('schedules').delete().eq('user_id', userId);
      if (selectedScheduleId) {
        const sched = schedules.find(s => s.id === Number(selectedScheduleId));
        if (sched) {
          // Insert a new per-user schedule row using the template's times
          await supabase.from('schedules').insert({
            user_id: userId,
            company_id: companyId,
            start_time: sched.start_time,
            end_time: sched.end_time,
            name: sched.name,
          });
        }
      }

      // Upload photo to faces bucket if a new one was chosen (used for Face ID)
      if (photoFile) {
        const { error: uploadError } = await supabase.storage
          .from('faces')
          .upload(`${userId}.jpg`, photoFile, { upsert: true, contentType: photoFile.type || 'image/jpeg' });
        if (uploadError) {
          toast(t('messages.user_created_photo_error', { defaultValue: 'Saved, but photo upload failed' }), 'warning');
        }
      }

      toast(user ? t('messages.updated') : t('messages.user_created'), 'success');
      onSaved();
      onClose();
    } catch (err: any) {
      toast(t('common.error') + ': ' + err.message, 'error');
    }
  };

  const toggleBranch = (id: number) => {
    setSelectedBranches(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const selectedScheduleLabel = useMemo(() => {
    if (!selectedScheduleId) return '';
    const s = schedules.find(x => x.id === Number(selectedScheduleId));
    return s ? (s.name || `${s.start_time?.slice(0, 5)} — ${s.end_time?.slice(0, 5)}`) : '';
  }, [selectedScheduleId, schedules]);

  return (
    <Modal isOpen={open} onClose={onClose} title={user ? t('users.modal.edit_title') : t('users.modal.add_title')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Photo */}
        <div className="flex items-center gap-4">
          <div className="relative">
            {photoPreview ? (
              <img src={photoPreview} alt="preview" className="h-16 w-16 rounded-2xl object-cover ring-2 ring-white dark:ring-slate-800 shadow-sm" />
            ) : user ? (
              <Avatar userId={user.id} name={`${firstName} ${lastName}`.trim() || user.full_name} className="h-16 w-16" rounded="rounded-2xl" />
            ) : (
              <div className="h-16 w-16 rounded-2xl bg-blue-50 dark:bg-slate-800 flex items-center justify-center text-blue-700 dark:text-blue-300 font-bold">?</div>
            )}
            <label className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-blue-600 text-white flex items-center justify-center cursor-pointer ring-2 ring-white dark:ring-slate-900 hover:bg-blue-700">
              <Camera className="h-3.5 w-3.5" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => onPickPhoto(e.target.files?.[0] || null)}
              />
            </label>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            <p className="font-semibold text-slate-700 dark:text-slate-300">{t('employee_modal.photo', { defaultValue: 'Profile photo' })}</p>
            <p>{t('employee_modal.photo_hint', { defaultValue: 'JPG / PNG. Used for the directory and Face ID.' })}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className={LABEL_CLASS}>{t('employee_modal.first_name')}</label>
            <input className={INPUT_CLASS} value={firstName} onChange={e => setFirstName(e.target.value)} required />
          </div>
          <div className="space-y-1">
            <label className={LABEL_CLASS}>{t('employee_modal.last_name')}</label>
            <input className={INPUT_CLASS} value={lastName} onChange={e => setLastName(e.target.value)} required />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className={LABEL_CLASS}>{t('employee_modal.country_code')}</label>
            <select className={INPUT_CLASS} value={countryCode} onChange={e => setCountryCode(e.target.value)}>
              {COUNTRY_CODES.map(c => (
                <option key={c.code} value={c.code}>{c.flag} {c.code}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1 col-span-2">
            <label className={LABEL_CLASS}>{t('employee_modal.phone')}</label>
            <input className={INPUT_CLASS} value={phone} onChange={e => setPhone(e.target.value)} placeholder="97 500 06 09" required />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className={LABEL_CLASS}>{t('employee_modal.position')}</label>
            <select className={INPUT_CLASS} value={positionId} onChange={e => setPositionId(e.target.value ? Number(e.target.value) : '')}>
              <option value="">—</option>
              {positions.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className={LABEL_CLASS}>{t('employee_modal.department')}</label>
            <select className={INPUT_CLASS} value={departmentId} onChange={e => setDepartmentId(e.target.value ? Number(e.target.value) : '')}>
              <option value="">—</option>
              {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className={LABEL_CLASS}>{t('employee_modal.branches')}</label>
          <div className="relative">
            <div
              onClick={() => setBranchPickerOpen(!branchPickerOpen)}
              className="min-h-[40px] cursor-pointer rounded-md border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1.5 flex flex-wrap items-center gap-1.5"
            >
              {selectedBranches.length === 0 && (
                <span className="text-sm text-slate-400">—</span>
              )}
              {selectedBranches.map(id => {
                const b = branches.find(x => x.id === id);
                if (!b) return null;
                return (
                  <span key={id} className="inline-flex items-center gap-1 rounded-md bg-indigo-100 dark:bg-indigo-900/30 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                    {b.name}
                    <button type="button" onClick={(e) => { e.stopPropagation(); toggleBranch(id); }} className="hover:text-red-600">
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
              <ChevronDown className="ml-auto h-4 w-4 text-slate-400" />
            </div>
            {branchPickerOpen && (
              <div className="absolute z-10 mt-1 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg max-h-48 overflow-y-auto">
                {branches.length === 0 && <div className="px-3 py-2 text-sm text-slate-500">—</div>}
                {branches.map(b => (
                  <div
                    key={b.id}
                    onClick={() => toggleBranch(b.id)}
                    className="px-3 py-2 text-sm cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 dark:text-slate-200"
                  >
                    {selectedBranches.includes(b.id) && <Check className="h-4 w-4 text-indigo-600" />}
                    <span className={selectedBranches.includes(b.id) ? '' : 'ml-6'}>{b.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <label className={LABEL_CLASS}>{t('employee_modal.schedule')}</label>
          <div className="relative">
            <div
              onClick={() => setScheduleOpen(!scheduleOpen)}
              className="min-h-[40px] cursor-pointer rounded-md border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 flex items-center justify-between text-sm dark:text-white"
            >
              <span className={selectedScheduleLabel ? '' : 'text-slate-400'}>
                {selectedScheduleLabel || '—'}
              </span>
              <ChevronDown className="h-4 w-4 text-slate-400" />
            </div>
            {scheduleOpen && (
              <div className="absolute z-10 mt-1 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg max-h-64 overflow-hidden flex flex-col">
                <div className="p-2 border-b border-slate-200 dark:border-slate-700">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      placeholder={t('employee_modal.schedule_search')}
                      value={scheduleSearch}
                      onChange={e => setScheduleSearch(e.target.value)}
                      className="h-9 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-transparent pl-8 pr-2 text-sm dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                </div>
                <div className="overflow-y-auto">
                  {filteredSchedules.length === 0 && <div className="px-3 py-2 text-sm text-slate-500">—</div>}
                  {filteredSchedules.map(s => {
                    const label = s.name || `${s.start_time?.slice(0, 5)} — ${s.end_time?.slice(0, 5)}`;
                    const isSelected = Number(selectedScheduleId) === s.id;
                    return (
                      <div
                        key={s.id}
                        onClick={() => { setSelectedScheduleId(s.id); setScheduleOpen(false); }}
                        className="px-3 py-2 text-sm cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 dark:text-slate-200"
                      >
                        {isSelected && <Check className="h-4 w-4 text-indigo-600" />}
                        <span className={isSelected ? '' : 'ml-6'}>{label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <label className={LABEL_CLASS}>{t('employee_modal.base_salary')}</label>
          <input type="number" className={INPUT_CLASS} value={baseSalary} onChange={e => setBaseSalary(parseFloat(e.target.value) || 0)} />
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>{t('users.modal.cancel')}</Button>
          <Button type="submit">{user ? t('users.modal.save') : t('users.modal.add')}</Button>
        </div>
      </form>
    </Modal>
  );
}
