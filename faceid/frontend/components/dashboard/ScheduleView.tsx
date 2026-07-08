import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { Clock, Edit2, Plus } from 'lucide-react';

interface Schedule {
  id: number;
  company_id: number;
  user_id: number;
  start_time: string;
  end_time: string;
}

interface User {
  id: number;
  full_name: string;
  phone_number: string;
  role: string;
  company_id: number;
}

interface ScheduleViewProps {
  companyId: number;
}

export default function ScheduleView({ companyId }: ScheduleViewProps) {
  const { t } = useTranslation();
  const [workers, setWorkers] = useState<User[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<number | ''>('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [workersRes, schedulesRes] = await Promise.all([
        supabase.from('users').select('*').eq('company_id', companyId).eq('role', 'worker'),
        supabase.from('schedules').select('*').eq('company_id', companyId),
      ]);
      if (workersRes.data) setWorkers(workersRes.data);
      if (schedulesRes.data) setSchedules(schedulesRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getScheduleForUser = (userId: number) => {
    return schedules.find(s => s.user_id === userId);
  };

  const openAdd = () => {
    setEditingSchedule(null);
    setSelectedUserId('');
    setStartTime('09:00');
    setEndTime('18:00');
    setShowModal(true);
  };

  const openEdit = (schedule: Schedule) => {
    setEditingSchedule(schedule);
    setSelectedUserId(schedule.user_id);
    setStartTime(schedule.start_time.slice(0, 5));
    setEndTime(schedule.end_time.slice(0, 5));
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;

    if (startTime >= endTime) {
      alert(t('schedule.time_error'));
      return;
    }

    try {
      if (editingSchedule) {
        const { error } = await supabase.from('schedules').update({
          start_time: startTime,
          end_time: endTime,
        }).eq('id', editingSchedule.id);
        if (error) throw error;
      } else {
        const existing = schedules.find(s => s.user_id === selectedUserId);
        if (existing) {
          const { error } = await supabase.from('schedules').update({
            start_time: startTime,
            end_time: endTime,
          }).eq('id', existing.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from('schedules').insert({
            company_id: companyId,
            user_id: selectedUserId,
            start_time: startTime,
            end_time: endTime,
          });
          if (error) throw error;
        }
      }
      setShowModal(false);
      fetchData();
    } catch (err: any) {
      alert(t('schedule.error') + ': ' + err.message);
    }
  };

  const workersWithoutSchedule = workers.filter(w => !schedules.find(s => s.user_id === w.id));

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
          {t('schedule.title')}
        </h2>
        <Button onClick={openAdd} className="gap-2">
          <Plus className="h-4 w-4" />
          {t('schedule.add_button')}
        </Button>
      </div>

      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent bg-slate-50/50 dark:bg-slate-900/50">
              <TableHead className="w-[80px]">{t('schedule.table.id')}</TableHead>
              <TableHead>{t('schedule.table.employee')}</TableHead>
              <TableHead>{t('schedule.table.phone')}</TableHead>
              <TableHead>{t('schedule.table.start')}</TableHead>
              <TableHead>{t('schedule.table.end')}</TableHead>
              <TableHead className="text-right">{t('schedule.table.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {workers.map((worker) => {
              const schedule = getScheduleForUser(worker.id);
              return (
                <TableRow key={worker.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                  <TableCell className="font-medium text-slate-500 dark:text-slate-400">#{worker.id}</TableCell>
                  <TableCell className="font-semibold text-slate-900 dark:text-white">{worker.full_name}</TableCell>
                  <TableCell className="text-slate-500 dark:text-slate-400">{worker.phone_number}</TableCell>
                  <TableCell>
                    {schedule ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-900/20 dark:text-emerald-400">
                        <Clock className="h-3 w-3" />
                        {schedule.start_time.slice(0, 5)}
                      </span>
                    ) : (
                      <span className="text-sm text-slate-400 dark:text-slate-500">{t('schedule.not_set')}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {schedule ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20 dark:bg-red-900/20 dark:text-red-400">
                        <Clock className="h-3 w-3" />
                        {schedule.end_time.slice(0, 5)}
                      </span>
                    ) : (
                      <span className="text-sm text-slate-400 dark:text-slate-500">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
                      onClick={() => schedule ? openEdit(schedule) : (() => { setEditingSchedule(null); setSelectedUserId(worker.id); setStartTime('09:00'); setEndTime('18:00'); setShowModal(true); })()}
                    >
                      {schedule ? <Edit2 className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
            {workers.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-slate-500 dark:text-slate-400 py-8">
                  {t('schedule.no_workers')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editingSchedule ? t('schedule.modal.edit_title') : t('schedule.modal.add_title')}>
        <form onSubmit={handleSave} className="space-y-4">
          {!editingSchedule && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('schedule.modal.employee')}</label>
              <select
                className="flex h-10 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2 dark:text-white"
                value={selectedUserId}
                onChange={e => setSelectedUserId(Number(e.target.value))}
                required
              >
                <option value="">{t('schedule.modal.select')}</option>
                {workers.map(w => (
                  <option key={w.id} value={w.id}>{w.full_name}</option>
                ))}
              </select>
            </div>
          )}
          {editingSchedule && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('schedule.modal.employee')}</label>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {workers.find(w => w.id === editingSchedule.user_id)?.full_name}
              </p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('schedule.modal.start')}</label>
              <input
                type="time"
                className="flex h-10 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2 dark:text-white"
                value={startTime}
                onChange={e => setStartTime(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('schedule.modal.end')}</label>
              <input
                type="time"
                className="flex h-10 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2 dark:text-white"
                value={endTime}
                onChange={e => setEndTime(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>{t('schedule.modal.cancel')}</Button>
            <Button type="submit">{t('schedule.modal.save')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
