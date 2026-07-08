"use client";
import { useEffect, useState, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import Sidebar from '@/components/Sidebar';
import StatsView from '@/components/dashboard/StatsView';
import EmployeeView from '@/components/dashboard/EmployeeView';
import CompanyView from '@/components/dashboard/CompanyView';
import ScheduleView from '@/components/dashboard/ScheduleView';
import ReportView from '@/components/dashboard/ReportView';
import HolidayView from '@/components/dashboard/HolidayView';
import DepartmentView from '@/components/dashboard/DepartmentView';
import PositionView from '@/components/dashboard/PositionView';
import FineView from '@/components/dashboard/FineView';
import SalaryPaymentView from '@/components/dashboard/SalaryPaymentView';
import ActivityView from '@/components/dashboard/ActivityView';
import BranchView from '@/components/dashboard/BranchView';
import DashboardOverview from '@/components/dashboard/DashboardOverview';
import AttendanceDiagnostics from '@/components/dashboard/AttendanceDiagnostics';
import EmployeeEditModal from '@/components/dashboard/EmployeeEditModal';
import WorkerSalaryView from '@/components/dashboard/WorkerSalaryView';
import WorkerFinesView from '@/components/dashboard/WorkerFinesView';
import WorkerRequestsView from '@/components/dashboard/WorkerRequestsView';
import WorkersLiveMapView from '@/components/dashboard/WorkersLiveMapView';
import { Modal } from '@/components/ui/Modal';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { LocationSearch } from '@/components/ui/LocationSearch';
import { LocationPicker } from '@/components/ui/LocationPicker';
import { Plus, Settings as SettingsIcon, MapPin, Search, ChevronLeft, ChevronRight, Download, Edit2, Trash2, Lock, Clock, User as UserIcon, AlertTriangle, Upload } from 'lucide-react';

interface User {
  id: number;
  phone_number: string;
  role: string;
  full_name: string;
  company_id: number;
  password?: string;
}

interface Company {
  id: number;
  name: string;
  lat: number;
  lon: number;
  address?: string;
  radius?: number;
  created_at: string;
  admin_name?: string;
}

interface Entry {
  id: number;
  user_id: number;
  company_id: number;
  time: string;
  type: string;
  full_name?: string;
}

interface Office {
  id: number;
  company_id: number;
  name: string;
  lat: number;
  lon: number;
  address?: string;
}

interface Schedule {
  id: number;
  company_id: number;
  user_id: number;
  start_time: string;
  end_time: string;
}

import { useTranslation } from 'react-i18next';
import { ModeToggle, LanguageToggle } from './ui/SettingsToggles';

const INPUT_CLASS = "flex h-9 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-600 dark:text-white";
const LABEL_CLASS = "text-sm font-medium text-slate-700 dark:text-slate-300";

export default function Dashboard({ user, onLogout }: { user: User, onLogout: () => void }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'stats' | 'users' | 'attendance' | 'companies' | 'offices' | 'schedules' | 'settings' | 'profile' | 'reports' | 'holidays' | 'departments' | 'positions' | 'fines' | 'payments' | 'activity' | 'diagnostics' | 'live_map' | 'help' | 'my_salary' | 'my_fines' | 'my_requests'>(
      user.role === 'worker' ? 'profile' : 'stats'
  );
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Data
  const [users, setUsers] = useState<User[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [offices, setOffices] = useState<Office[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);

  // Forms state
  const [showAddCompany, setShowAddCompany] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyLocation, setNewCompanyLocation] = useState('');
  const [newCompanyAdminName, setNewCompanyAdminName] = useState('');
  const [newCompanyAdminPhone, setNewCompanyAdminPhone] = useState('');
  const [newCompanyAddress, setNewCompanyAddress] = useState('');

  const [showAddUser, setShowAddUser] = useState(false);
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserCompanyId, setNewUserCompanyId] = useState<number | string>('');
  const [newUserPhoto, setNewUserPhoto] = useState<File | null>(null);

  // Office State
  const [showAddOffice, setShowAddOffice] = useState(false);
  const [newOfficeName, setNewOfficeName] = useState('');
  const [newOfficeLocation, setNewOfficeLocation] = useState('');
  const [newOfficeAddress, setNewOfficeAddress] = useState('');
  const [newOfficeRadius, setNewOfficeRadius] = useState(200);

  // Edit Company State
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [editCompanyName, setEditCompanyName] = useState('');
  const [editCompanyLocation, setEditCompanyLocation] = useState('');
  const [editCompanyAddress, setEditCompanyAddress] = useState('');

  // Edit Office State
  const [editingOffice, setEditingOffice] = useState<Office | null>(null);
  const [editOfficeName, setEditOfficeName] = useState('');
  const [editOfficeLocation, setEditOfficeLocation] = useState('');
  const [editOfficeAddress, setEditOfficeAddress] = useState('');
  const [editOfficeRadius, setEditOfficeRadius] = useState(200);

  // Edit User State
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserPhone, setEditUserPhone] = useState('');
  const [editUserRole, setEditUserRole] = useState('');
  const [editUserPassword, setEditUserPassword] = useState('');
  const [editUserPhoto, setEditUserPhoto] = useState<File | null>(null);

  // Delete confirm
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; userId: number | null; userName: string }>({ open: false, userId: null, userName: '' });
  const [deleteOfficeConfirm, setDeleteOfficeConfirm] = useState<{ open: boolean; officeId: number | null; officeName: string }>({ open: false, officeId: null, officeName: '' });

  // Attendance filter & pagination
  const [attendanceDateFilter, setAttendanceDateFilter] = useState('');
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [attendancePage, setAttendancePage] = useState(0);
  const ATTENDANCE_PER_PAGE = 20;

  // Password change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPasswordVal, setConfirmPasswordVal] = useState('');

  // Geofencing radius
  const [editCompanyRadius, setEditCompanyRadius] = useState(200);

  // New employee modal (rich modal with departments/positions/branches/schedule)
  const [employeeModalUser, setEmployeeModalUser] = useState<User | null>(null);
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);

  // Debounced refetch: coalesces bursts of realtime events (e.g. many workers
  // checking in at 9:00) into a single fetch instead of one fetchData() per row.
  const fetchDataRef = useRef<() => void>(() => {});
  useEffect(() => { fetchDataRef.current = fetchData; });
  const refetchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleRefetch = useCallback(() => {
    if (refetchTimer.current) clearTimeout(refetchTimer.current);
    refetchTimer.current = setTimeout(() => fetchDataRef.current(), 800);
  }, []);

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  // Real-time subscription for entries — scoped to this company so other tenants'
  // check-ins don't trigger a full refetch. super_admin tabs don't surface live
  // entries, so skip the subscription there entirely.
  useEffect(() => {
    if (user.role === 'super_admin') return;
    const channel = supabase.channel('entries-realtime')
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'entries', filter: `company_id=eq.${user.company_id}` },
        () => scheduleRefetch())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user.role, user.company_id, scheduleRefetch]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const isSuper = user.role === 'super_admin';
      const wantEntries = activeTab === 'attendance' || activeTab === 'stats' || activeTab === 'profile';
      const wantSchedules = wantEntries;
      const wantOffices = activeTab === 'offices' || user.role === 'company_admin';

      // --- Build queries (no awaits yet) ---
      let usersQuery = supabase.from('users').select('*');
      if (user.role === 'worker') usersQuery = usersQuery.eq('id', user.id);
      else if (user.role === 'company_admin') usersQuery = usersQuery.eq('company_id', user.company_id);
      else if (isSuper) usersQuery = usersQuery.in('role', ['super_admin', 'company_admin']);

      let entriesQuery = supabase.from('entries').select('*').order('time', { ascending: false }).limit(500);
      if (!isSuper) entriesQuery = entriesQuery.eq('company_id', user.company_id);
      if (user.role === 'worker') entriesQuery = entriesQuery.eq('user_id', user.id);

      let officesQuery = supabase.from('offices').select('*');
      if (user.role === 'company_admin') officesQuery = officesQuery.eq('company_id', user.company_id);

      let schedQuery = supabase.from('schedules').select('*');
      if (!isSuper) schedQuery = schedQuery.eq('company_id', user.company_id);

      // --- Fire everything at once (was a 5–7 step sequential waterfall) ---
      const [usersRes, adminsRes, companiesRes, officesRes, entriesRes, schedRes] = await Promise.all([
        usersQuery,
        isSuper
          ? supabase.from('users').select('id, full_name, company_id, role').eq('role', 'company_admin')
          : Promise.resolve({ data: null as any[] | null }),
        isSuper
          ? supabase.from('companies').select('*')
          : Promise.resolve({ data: null as any[] | null, error: null as any }),
        wantOffices ? officesQuery : Promise.resolve({ data: null as any[] | null }),
        wantEntries ? entriesQuery : Promise.resolve({ data: null as any[] | null }),
        wantSchedules ? schedQuery : Promise.resolve({ data: null as any[] | null }),
      ]);

      const usersData = usersRes.data;
      if (usersData) setUsers(usersData);

      if (isSuper) {
        const companyAdmins = adminsRes.data || [];
        let finalCompanies: Company[] = [];
        if (!(companiesRes as any).error && companiesRes.data) {
          finalCompanies = companiesRes.data as Company[];
        } else {
          // rare fallback path only
          const { data: configData } = await supabase.from('company_config').select('*');
          if (configData) {
            finalCompanies = configData.map((c: any) => ({
              id: c.id,
              name: c.company_name || t('common.unknown'),
              lat: c.lat,
              lon: c.lon,
              created_at: new Date().toISOString(),
            }));
          }
        }
        if (finalCompanies.length > 0) {
          finalCompanies = finalCompanies.map((comp) => {
            const admin = companyAdmins.find((u: any) => u.company_id === comp.id);
            return { ...comp, admin_name: admin ? admin.full_name : t('companies.no_admin') };
          });
        }
        setCompanies(finalCompanies);
      }

      if (wantOffices && officesRes.data) setOffices(officesRes.data);

      if (wantEntries && entriesRes.data) {
        // O(n+m) lookup instead of allUsers.find() inside the map (was O(n*m))
        const nameById = new Map((usersData || []).map((u: any) => [u.id, u.full_name]));
        const joinedEntries = entriesRes.data.map((entry: any) => ({
          ...entry,
          full_name: nameById.get(entry.user_id) ?? t('common.unknown'),
        }));
        setEntries(joinedEntries);
      }

      if (wantSchedules && schedRes.data) setSchedules(schedRes.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  // Check if entry is late
  const isLate = (entry: Entry): boolean => {
    if (entry.type !== 'in') return false;
    const schedule = schedules.find(s => s.user_id === entry.user_id);
    if (!schedule) return false;
    const entryDate = new Date(entry.time);
    const [hours, minutes] = schedule.start_time.split(':').map(Number);
    const scheduleDate = new Date(entryDate);
    scheduleDate.setHours(hours, minutes, 0, 0);
    return entryDate > scheduleDate;
  };

  // Filtered & paginated attendance
  const filteredEntries = entries.filter(e => {
    const matchesSearch = !attendanceSearch ||
      (e.full_name || '').toLowerCase().includes(attendanceSearch.toLowerCase());
    const matchesDate = !attendanceDateFilter ||
      e.time.startsWith(attendanceDateFilter);
    return matchesSearch && matchesDate;
  });
  const totalAttendancePages = Math.max(1, Math.ceil(filteredEntries.length / ATTENDANCE_PER_PAGE));
  const paginatedEntries = filteredEntries.slice(
    attendancePage * ATTENDANCE_PER_PAGE,
    (attendancePage + 1) * ATTENDANCE_PER_PAGE
  );

  // CSV Export
  const handleExportCSV = () => {
    const headers = [t('attendance.table.time'), t('attendance.table.employee'), t('attendance.table.status')];
    const rows = filteredEntries.map(e => [
      new Date(e.time).toLocaleString(),
      e.full_name || '',
      e.type === 'in' ? t('attendance.table.in') : t('attendance.table.out')
    ]);
    const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddCompany = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
          let lat = 0, lon = 0;
          if (newCompanyLocation.includes(',')) {
              [lat, lon] = newCompanyLocation.split(',').map(s => parseFloat(s.trim()));
          }

          const { data: companyData, error: companyError } = await supabase.from('companies').insert({
              name: newCompanyName,
              lat: lat,
              lon: lon,
              address: newCompanyAddress
          }).select().single();

          if (companyError) throw companyError;

          if (companyData && newCompanyAdminName && newCompanyAdminPhone) {
              const { error: userError } = await supabase.from('users').insert({
                  phone_number: newCompanyAdminPhone,
                  full_name: newCompanyAdminName,
                  company_id: companyData.id,
                  role: 'company_admin',
                  password: '12345'
              });

              if (userError) {
                  toast(t('messages.company_created_admin_error') + ': ' + userError.message, 'warning');
              } else {
                  toast(t('messages.company_and_admin_created'), 'success');
              }
          } else {
              toast(t('messages.company_created'), 'success');
          }

          setShowAddCompany(false);
          setNewCompanyName('');
          setNewCompanyLocation('');
          setNewCompanyAdminName('');
          setNewCompanyAdminPhone('');
          setNewCompanyAddress('');
          fetchData();
      } catch (err: any) {
          toast(t('common.error') + ': ' + err.message, 'error');
      }
  };

  const handleAddUser = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
          const targetCompanyId = user.role === 'super_admin' ? newUserCompanyId : user.company_id;

          if (!targetCompanyId && user.role === 'super_admin') {
              toast(t('messages.select_company'), 'warning');
              return;
          }

          const { data: newUser, error } = await supabase.from('users').insert({
              phone_number: newUserPhone,
              full_name: newUserName,
              company_id: targetCompanyId,
              role: 'worker',
              password: '12345'
          }).select().single();

          if (error) throw error;

          if (newUser && newUserPhoto) {
              const fileName = `${newUser.id}.jpg`;
              const { error: uploadError } = await supabase.storage
                  .from('faces')
                  .upload(fileName, newUserPhoto, { upsert: true });

              if (uploadError) {
                  toast(t('messages.user_created_photo_error'), 'warning');
              }
          }

          toast(t('messages.user_created'), 'success');
          setShowAddUser(false);
          setNewUserPhone('');
          setNewUserName('');
          setNewUserCompanyId('');
          setNewUserPhoto(null);
          fetchData();
      } catch (err: any) {
          toast(t('common.error') + ': ' + err.message, 'error');
      }
  };

  const handleAddOffice = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
          let lat = 0, lon = 0;
          if (newOfficeLocation.includes(',')) {
              [lat, lon] = newOfficeLocation.split(',').map(s => parseFloat(s.trim()));
          }
          if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) {
              toast(t('offices.modal.location_required', { defaultValue: 'Please select the office location on the map' }), 'warning');
              return;
          }

          const { error } = await supabase.from('offices').insert({
              company_id: user.company_id,
              name: newOfficeName,
              lat: lat,
              lon: lon,
              radius: newOfficeRadius,
              address: newOfficeAddress
          });

          if (error) throw error;

          toast(t('messages.office_created'), 'success');
          setShowAddOffice(false);
          setNewOfficeName('');
          setNewOfficeLocation('');
          setNewOfficeAddress('');
          setNewOfficeRadius(200);
          fetchData();
      } catch (err: any) {
          toast(t('common.error') + ': ' + err.message, 'error');
      }
  };

  const handleUpdateOwnCompany = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
          const { error } = await supabase.from('companies').update({
              name: editCompanyName,
              lat: parseFloat(editCompanyLocation.split(',')[0]),
              lon: parseFloat(editCompanyLocation.split(',')[1]),
              address: editCompanyAddress,
              radius: editCompanyRadius
          }).eq('id', user.company_id);

          if (error) throw error;
          toast(t('messages.company_updated'), 'success');
          fetchData();
      } catch (err: any) {
          toast(t('common.error') + ': ' + err.message, 'error');
      }
  };

  const startEditCompany = (c: Company) => {
      setEditingCompany(c);
      setEditCompanyName(c.name);
      setEditCompanyLocation(`${c.lat}, ${c.lon}`);
      setEditCompanyAddress(c.address || '');
  };

  const handleUpdateCompany = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingCompany) return;

      try {
          let lat = editingCompany.lat, lon = editingCompany.lon;
          if (editCompanyLocation.includes(',')) {
              [lat, lon] = editCompanyLocation.split(',').map(s => parseFloat(s.trim()));
          }

          const { error } = await supabase.from('companies').update({
              name: editCompanyName,
              lat: lat,
              lon: lon,
              address: editCompanyAddress
          }).eq('id', editingCompany.id);

          if (error) throw error;

          toast(t('messages.company_updated'), 'success');
          setEditingCompany(null);
          fetchData();
      } catch (err: any) {
          toast(t('common.error') + ': ' + err.message, 'error');
      }
  };

  // Office edit/delete
  const startEditOffice = (o: Office) => {
      setEditingOffice(o);
      setEditOfficeName(o.name);
      setEditOfficeLocation(`${o.lat}, ${o.lon}`);
      setEditOfficeAddress(o.address || '');
      setEditOfficeRadius((o as any).radius || 200);
  };

  const handleUpdateOffice = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingOffice) return;
      try {
          let lat = editingOffice.lat, lon = editingOffice.lon;
          if (editOfficeLocation.includes(',')) {
              [lat, lon] = editOfficeLocation.split(',').map(s => parseFloat(s.trim()));
          }
          if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) {
              toast(t('offices.modal.location_required', { defaultValue: 'Please select the office location on the map' }), 'warning');
              return;
          }
          const { error } = await supabase.from('offices').update({
              name: editOfficeName,
              lat: lat,
              lon: lon,
              radius: editOfficeRadius,
              address: editOfficeAddress
          }).eq('id', editingOffice.id);
          if (error) throw error;
          toast(t('messages.office_updated'), 'success');
          setEditingOffice(null);
          fetchData();
      } catch (err: any) {
          toast(t('common.error') + ': ' + err.message, 'error');
      }
  };

  const handleDeleteOffice = async (officeId: number) => {
      try {
          const { error } = await supabase.from('offices').delete().eq('id', officeId);
          if (error) throw error;
          toast(t('messages.office_deleted'), 'success');
          fetchData();
      } catch (err: any) {
          toast(t('common.error') + ': ' + err.message, 'error');
      }
  };

  const startEditUser = (u: any) => {
      setEditingUser(u);
      setEditUserName(u.full_name);
      setEditUserPhone(u.phone_number);
      setEditUserRole(u.role);
      setEditUserPassword(u.password || '');
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingUser) return;

      try {
          const updateData: any = {
              full_name: editUserName,
              phone_number: editUserPhone,
          };

          if (editUserPassword) {
              updateData.password = editUserPassword;
          }

          if (editingUser.role !== 'worker' && editUserRole) {
              updateData.role = editUserRole;
          }

          const { error } = await supabase.from('users').update(updateData).eq('id', editingUser.id);

          if (error) throw error;

          if (editUserPhoto) {
              const fileName = `${editingUser.id}.jpg`;
              const { error: uploadError } = await supabase.storage
                  .from('faces')
                  .upload(fileName, editUserPhoto, { upsert: true });

              if (uploadError) {
                  toast(t('messages.updated_photo_error'), 'warning');
              }
          }

          toast(t('messages.updated'), 'success');
          setEditingUser(null);
          setEditUserPhoto(null);
          fetchData();
      } catch (err: any) {
          toast(t('common.error') + ': ' + err.message, 'error');
      }
  };

  const handleDeleteUser = async (userId: number) => {
      try {
          // Delete face photo
          await supabase.storage.from('faces').remove([`${userId}.jpg`]);
          // Cascade-delete all user-related rows (cleanup orphans)
          await Promise.all([
              supabase.from('schedules').delete().eq('user_id', userId),
              supabase.from('entries').delete().eq('user_id', userId),
              supabase.from('user_branches').delete().eq('user_id', userId),
              supabase.from('fine_charges').delete().eq('user_id', userId),
              supabase.from('salary_payments').delete().eq('user_id', userId),
              supabase.from('salary_bonuses').delete().eq('user_id', userId),
              supabase.from('extra_work_requests').delete().eq('user_id', userId),
              supabase.from('activity_log').delete().eq('user_id', userId),
          ]);
          // Delete user
          const { error } = await supabase.from('users').delete().eq('id', userId);
          if (error) throw error;
          toast(t('messages.user_deleted'), 'success');
          fetchData();
      } catch (err: any) {
          toast(t('common.error') + ': ' + err.message, 'error');
      }
  };

  // Password change
  const handleChangePassword = async (e: React.FormEvent) => {
      e.preventDefault();
      if (newPassword !== confirmPasswordVal) {
          toast(t('messages.password_mismatch'), 'error');
          return;
      }
      try {
          const { data } = await supabase.from('users').select('password').eq('id', user.id).single();
          if (!data || data.password !== currentPassword) {
              toast(t('messages.wrong_password'), 'error');
              return;
          }
          const { error } = await supabase.from('users').update({ password: newPassword }).eq('id', user.id);
          if (error) throw error;
          toast(t('messages.password_changed'), 'success');
          setCurrentPassword('');
          setNewPassword('');
          setConfirmPasswordVal('');
      } catch (err: any) {
          toast(t('common.error') + ': ' + err.message, 'error');
      }
  };

  // CSV Import handler
  const handleCSVImport = async (file: File) => {
    try {
      const text = await file.text();
      const lines = text.split('\n').filter(l => l.trim());
      if (lines.length < 2) return;

      const rows = lines.slice(1).map(line => {
        const cols = line.split(',').map(c => c.trim().replace(/^"|"$/g, ''));
        return { full_name: cols[0], phone_number: cols[1] };
      }).filter(r => r.full_name && r.phone_number);

      const inserts = rows.map(r => ({
        full_name: r.full_name,
        phone_number: r.phone_number,
        company_id: user.company_id,
        role: 'worker',
        password: '12345'
      }));

      const { error } = await supabase.from('users').insert(inserts);
      if (error) throw error;
      toast(t('messages.import_success', { count: rows.length }), 'success');
      fetchData();
    } catch (err: any) {
      toast(t('messages.import_error') + ': ' + err.message, 'error');
    }
  };

  // Worker profile data
  const mySchedule = schedules.find(s => s.user_id === user.id);
  const myCompany = companies.find(c => c.id === user.company_id);

  return (
    <div className="flex min-h-screen bg-[#f0f2f5] font-sans text-slate-800">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        userRole={user.role}
        onLogout={onLogout}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
      />

      <div className="flex-1 lg:ml-64 p-4 lg:p-8 overflow-y-auto h-screen dark:bg-slate-950 dark:text-slate-50 transition-colors">
        {/* Header with Toggles */}
        <div className="flex justify-end items-center gap-3 mb-6 pl-10 lg:pl-0">
            <LanguageToggle />
            <ModeToggle />
        </div>

        {loading ? (
           <div className="h-full flex items-center justify-center">
             <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
           </div>
        ) : (
          <>
            {activeTab === 'stats' && user.role === 'company_admin' && (
              <DashboardOverview companyId={user.company_id} />
            )}

            {activeTab === 'stats' && user.role !== 'company_admin' && (
              <StatsView
                entries={entries}
                users={users}
                companies={companies}
                userRole={user.role}
                schedules={schedules}
              />
            )}

            {activeTab === 'users' && (
              <EmployeeView
                users={users}
                userRole={user.role}
                currentUser={user}
                onAddUser={() => {
                  if (user.role === 'company_admin') {
                    setEmployeeModalUser(null);
                    setEmployeeModalOpen(true);
                  } else {
                    setShowAddUser(true);
                  }
                }}
                onEditUser={(u: any) => {
                  if (user.role === 'company_admin' && u.role === 'worker') {
                    setEmployeeModalUser(u);
                    setEmployeeModalOpen(true);
                  } else {
                    startEditUser(u);
                  }
                }}
                onDeleteUser={(u: any) => setDeleteConfirm({ open: true, userId: u.id, userName: u.full_name })}
                onImportCSV={handleCSVImport}
              />
            )}

            {activeTab === 'departments' && (
              <DepartmentView companyId={user.company_id} />
            )}

            {activeTab === 'positions' && (
              <PositionView companyId={user.company_id} />
            )}

            {activeTab === 'fines' && (
              <FineView companyId={user.company_id} companyName={companies.find(c => c.id === user.company_id)?.name} />
            )}

            {activeTab === 'payments' && (
              <SalaryPaymentView companyId={user.company_id} />
            )}

            {activeTab === 'activity' && (
              <ActivityView companyId={user.company_id} />
            )}

            {activeTab === 'diagnostics' && (
              <AttendanceDiagnostics companyId={user.company_id} />
            )}

            {activeTab === 'live_map' && (
              <WorkersLiveMapView companyId={user.company_id} />
            )}

            {activeTab === 'my_salary' && user.role === 'worker' && (
              <WorkerSalaryView userId={user.id} baseSalary={Number((user as any).base_salary || 0)} />
            )}

            {activeTab === 'my_fines' && user.role === 'worker' && (
              <WorkerFinesView userId={user.id} />
            )}

            {activeTab === 'my_requests' && user.role === 'worker' && (
              <WorkerRequestsView userId={user.id} companyId={user.company_id} />
            )}

            {activeTab === 'companies' && (
              <CompanyView
                companies={companies}
                onAddCompany={() => setShowAddCompany(true)}
                onEditCompany={startEditCompany}
              />
            )}

            {/* Worker Profile */}
            {activeTab === 'profile' && user.role === 'worker' && (
              <div className="space-y-6 animate-in fade-in duration-500">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('profile.title')}</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Personal Info */}
                  <Card className="p-6 border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="p-2 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg text-indigo-600 dark:text-indigo-400">
                        <UserIcon className="h-5 w-5" />
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t('profile.info')}</h3>
                    </div>
                    <div className="space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="h-16 w-16 rounded-full overflow-hidden ring-2 ring-indigo-100 dark:ring-slate-700 shadow bg-slate-100 dark:bg-slate-800 flex items-center justify-center relative">
                          <img
                            src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/faces/${user.id}.jpg?t=${new Date().getTime()}`}
                            alt={user.full_name}
                            className="h-full w-full object-cover relative z-10"
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                          <UserIcon className="h-8 w-8 absolute text-slate-400" />
                        </div>
                        <div>
                          <p className="text-lg font-bold text-slate-900 dark:text-white">{user.full_name}</p>
                          <p className="text-sm text-slate-500 dark:text-slate-400">{user.phone_number}</p>
                        </div>
                      </div>
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-slate-500 dark:text-slate-400">{t('profile.role')}</span>
                          <span className="text-sm font-medium text-slate-900 dark:text-white">{t('users.roles.worker')}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-slate-500 dark:text-slate-400">ID</span>
                          <span className="text-sm font-medium text-slate-900 dark:text-white">#{user.id}</span>
                        </div>
                      </div>
                    </div>
                  </Card>

                  {/* Schedule */}
                  <Card className="p-6 border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="p-2 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg text-emerald-600 dark:text-emerald-400">
                        <Clock className="h-5 w-5" />
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t('profile.schedule')}</h3>
                    </div>
                    {mySchedule ? (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between p-4 rounded-xl bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-900/30">
                          <div>
                            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium uppercase">{t('profile.start_time')}</p>
                            <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">{mySchedule.start_time.slice(0, 5)}</p>
                          </div>
                          <div className="text-slate-300 dark:text-slate-600 text-2xl">—</div>
                          <div className="text-right">
                            <p className="text-xs text-red-600 dark:text-red-400 font-medium uppercase">{t('profile.end_time')}</p>
                            <p className="text-2xl font-bold text-red-700 dark:text-red-300">{mySchedule.end_time.slice(0, 5)}</p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-400 dark:text-slate-500 text-center py-8">{t('profile.no_schedule')}</p>
                    )}
                  </Card>
                </div>

                {/* Password Change */}
                <Card className="p-6 border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
                  <div className="flex items-center gap-3 mb-5">
                    <div className="p-2 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-amber-600 dark:text-amber-400">
                      <Lock className="h-5 w-5" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t('settings.password_section')}</h3>
                  </div>
                  <form onSubmit={handleChangePassword} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className={LABEL_CLASS}>{t('settings.current_password')}</label>
                      <input type="password" className={INPUT_CLASS} value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required />
                    </div>
                    <div className="space-y-1">
                      <label className={LABEL_CLASS}>{t('settings.new_password')}</label>
                      <input type="password" className={INPUT_CLASS} value={newPassword} onChange={e => setNewPassword(e.target.value)} required />
                    </div>
                    <div className="space-y-1">
                      <label className={LABEL_CLASS}>{t('settings.confirm_password')}</label>
                      <div className="flex gap-2">
                        <input type="password" className={INPUT_CLASS} value={confirmPasswordVal} onChange={e => setConfirmPasswordVal(e.target.value)} required />
                        <Button type="submit" className="shrink-0">{t('settings.change_password')}</Button>
                      </div>
                    </div>
                  </form>
                </Card>

                {/* My Attendance */}
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-3">{t('profile.my_attendance')}</h3>
                  <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50/50 dark:bg-slate-900/50 hover:bg-transparent">
                          <TableHead>{t('attendance.table.time')}</TableHead>
                          <TableHead>{t('attendance.table.status')}</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {entries.slice(0, 20).map((e) => (
                          <TableRow key={e.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                            <TableCell className="text-slate-500 dark:text-slate-400">{new Date(e.time).toLocaleString()}</TableCell>
                            <TableCell>
                              <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset ${
                                e.type === 'in'
                                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-900/20 dark:text-emerald-400'
                                  : 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-900/20 dark:text-red-400'
                              }`}>
                                {e.type === 'in' ? t('attendance.table.in') : t('attendance.table.out')}
                              </span>
                            </TableCell>
                            <TableCell>
                              {isLate(e) && (
                                <span className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-900/20 dark:text-amber-400">
                                  <AlertTriangle className="h-3 w-3" />
                                  {t('attendance.late')}
                                </span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                        {entries.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={3} className="text-center text-slate-500 dark:text-slate-400 py-8">{t('common.no_data')}</TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </Card>
                </div>
              </div>
            )}

            {activeTab === 'attendance' && (
              <div className="space-y-6 animate-in fade-in duration-500">
                 <div className="flex items-center justify-between flex-wrap gap-4">
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('attendance.title')}</h2>
                    <div className="flex items-center gap-3 flex-wrap">
                        <div className="relative">
                            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                            <input
                                type="text"
                                placeholder={t('common.search')}
                                value={attendanceSearch}
                                onChange={e => { setAttendanceSearch(e.target.value); setAttendancePage(0); }}
                                className="h-9 w-48 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:text-white"
                            />
                        </div>
                        <input
                            type="date"
                            value={attendanceDateFilter}
                            onChange={e => { setAttendanceDateFilter(e.target.value); setAttendancePage(0); }}
                            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:text-white"
                        />
                        {attendanceDateFilter && (
                            <Button variant="ghost" size="sm" onClick={() => setAttendanceDateFilter('')}>
                                {t('common.clear')}
                            </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={handleExportCSV} className="gap-1">
                            <Download className="h-4 w-4" />
                            {t('attendance.export_csv')}
                        </Button>
                    </div>
                 </div>
                 <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/50 dark:bg-slate-900/50 hover:bg-transparent">
                                <TableHead>{t('attendance.table.time')}</TableHead>
                                <TableHead>{t('attendance.table.employee')}</TableHead>
                                <TableHead>{t('attendance.table.status')}</TableHead>
                                <TableHead></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {paginatedEntries.map((e) => (
                                <TableRow key={e.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                                    <TableCell className="text-slate-500 dark:text-slate-400">{new Date(e.time).toLocaleString()}</TableCell>
                                    <TableCell className="font-medium text-slate-900 dark:text-white">{e.full_name}</TableCell>
                                    <TableCell>
                                        <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset ${
                                            e.type === 'in'
                                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-900/20 dark:text-emerald-400'
                                            : 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-900/20 dark:text-red-400'
                                        }`}>
                                            {e.type === 'in' ? t('attendance.table.in') : t('attendance.table.out')}
                                        </span>
                                    </TableCell>
                                    <TableCell>
                                        {isLate(e) && (
                                            <span className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-900/20 dark:text-amber-400">
                                                <AlertTriangle className="h-3 w-3" />
                                                {t('attendance.late')}
                                            </span>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                            {paginatedEntries.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={4} className="text-center text-slate-500 dark:text-slate-400 py-8">
                                        {t('common.no_data')}
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                 </Card>
                 {/* Pagination */}
                 {filteredEntries.length > ATTENDANCE_PER_PAGE && (
                    <div className="flex items-center justify-between">
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            {t('common.showing')} {attendancePage * ATTENDANCE_PER_PAGE + 1}-{Math.min((attendancePage + 1) * ATTENDANCE_PER_PAGE, filteredEntries.length)} / {filteredEntries.length}
                        </p>
                        <div className="flex items-center gap-2">
                            <Button variant="ghost" size="sm" disabled={attendancePage === 0} onClick={() => setAttendancePage(p => p - 1)}>
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{attendancePage + 1} / {totalAttendancePages}</span>
                            <Button variant="ghost" size="sm" disabled={attendancePage >= totalAttendancePages - 1} onClick={() => setAttendancePage(p => p + 1)}>
                                <ChevronRight className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                 )}
              </div>
            )}

            {activeTab === 'offices' && (
               <BranchView companyId={user.company_id} companyName={companies.find(c => c.id === user.company_id)?.name} />
            )}

            {activeTab === 'schedules' && (
                <ScheduleView companyId={user.company_id} />
            )}

            {activeTab === 'reports' && (
                <ReportView companyId={user.company_id} userRole={user.role} />
            )}

            {activeTab === 'holidays' && (
                <HolidayView companyId={user.company_id} />
            )}

            {activeTab === 'settings' && (
                <div className="animate-in fade-in duration-500 space-y-5">
                    {/* Profile header card */}
                    <Card className="p-6 border-0 ring-1 ring-slate-200 dark:ring-slate-800 bg-white dark:bg-slate-900">
                      <div className="flex items-start gap-5 flex-wrap">
                        <div className="h-20 w-20 rounded-2xl bg-blue-50 ring-2 ring-white shadow-sm overflow-hidden relative flex items-center justify-center text-2xl font-bold text-blue-700 flex-shrink-0">
                          <img
                            src={`${process.env.NEXT_PUBLIC_SUPABASE_URL || ''}/storage/v1/object/public/faces/${user.id}.jpg`}
                            alt={user.full_name}
                            className="absolute inset-0 h-full w-full object-cover"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                          />
                          <span>{(user.full_name || '?').slice(0, 1)}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight truncate">{user.full_name}</h2>
                          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                            {user.role === 'super_admin' ? t('users.roles.super_admin') : t('users.roles.company_admin')}
                          </p>
                          <div className="mt-3 flex items-center gap-4 flex-wrap text-xs">
                            <div>
                              <p className="font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500 text-[10px]">{t('settings.department', { defaultValue: 'Department' })}</p>
                              <p className="font-semibold text-slate-900 dark:text-white mt-0.5">Operations</p>
                            </div>
                            <div>
                              <p className="font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500 text-[10px]">{t('settings.role_short', { defaultValue: 'Role' })}</p>
                              <p className="font-semibold text-blue-700 mt-0.5">
                                {user.role === 'super_admin' ? 'Super Admin' : 'Company Admin'}
                              </p>
                            </div>
                            <div>
                              <p className="font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500 text-[10px]">{t('settings.locations', { defaultValue: 'Locations' })}</p>
                              <p className="font-semibold text-slate-900 dark:text-white mt-0.5">12 Locations</p>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 ml-auto">
                          <Button variant="outline" className="rounded-full">
                            {t('settings.manage_role', { defaultValue: 'Manage Role' })}
                          </Button>
                          <Button className="rounded-full">
                            {t('settings.account_settings', { defaultValue: 'Account Settings' })}
                          </Button>
                        </div>
                      </div>
                    </Card>

                    {/* Face ID Administration */}
                    <Card className="p-6 border-0 ring-1 ring-slate-200 dark:ring-slate-800 bg-white dark:bg-slate-900">
                      <div className="flex items-center justify-between flex-wrap gap-3">
                        <div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">{t('settings.face_admin', { defaultValue: 'Face ID Administration' })}</h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Enroll new employees and verify access.</p>
                        </div>
                        <button className="text-xs font-bold text-blue-600 hover:underline">{t('common.view_all_terminals', { defaultValue: 'View All Terminals' })}</button>
                      </div>
                      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="rounded-xl bg-blue-50/40 dark:bg-blue-900/10 ring-1 ring-blue-100 dark:ring-blue-900/30 p-4 flex items-center gap-3">
                          <div className="h-10 w-10 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                            <UserIcon className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 dark:text-white">{t('settings.enroll_new', { defaultValue: 'Enroll New Employee' })}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">Guide a user through high precision biometric setup.</p>
                          </div>
                        </div>
                        <div className="rounded-xl bg-rose-50/40 dark:bg-rose-900/10 ring-1 ring-rose-100 dark:ring-rose-900/30 p-4 flex items-center gap-3">
                          <div className="h-10 w-10 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
                            <Lock className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 dark:text-white">{t('settings.revoke_access', { defaultValue: 'Revoke Access' })}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">Suspend biometric access from a terminal.</p>
                          </div>
                        </div>
                      </div>
                    </Card>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      {/* Organization Details */}
                      {user.role === 'company_admin' && (
                        <Card className="p-6 border-0 ring-1 ring-slate-200 dark:ring-slate-800 bg-white dark:bg-slate-900">
                          <div className="flex items-center gap-2 mb-4">
                            <SettingsIcon className="h-4 w-4 text-blue-600" />
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">{t('settings.org_details', { defaultValue: 'Organization Details' })}</h3>
                          </div>
                          <form onSubmit={handleUpdateOwnCompany} className="space-y-4">
                            <div className="space-y-2">
                              <label className={LABEL_CLASS}>{t('settings.name')}</label>
                              <input
                                className="flex h-10 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                                value={editCompanyName}
                                onChange={e => setEditCompanyName(e.target.value)}
                                required
                              />
                            </div>
                            <div className="space-y-2">
                              <label className={LABEL_CLASS}>{t('settings.location')}</label>
                              <LocationSearch value={editCompanyLocation} onChange={(coords, name) => { setEditCompanyLocation(coords); setEditCompanyAddress(name); }} placeholder={t('common.search_address')} />
                            </div>
                            <div className="space-y-2">
                              <label className={LABEL_CLASS}>{t('settings.radius')}</label>
                              <input
                                type="number"
                                className="flex h-10 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                                value={editCompanyRadius}
                                onChange={e => setEditCompanyRadius(parseInt(e.target.value) || 0)}
                                min={50}
                                max={5000}
                              />
                            </div>
                            <div className="flex items-center gap-2 pt-2">
                              <Button type="button" variant="outline" className="rounded-lg">{t('settings.download_certificate', { defaultValue: 'Download Certificate' })}</Button>
                              <Button type="submit" className="rounded-lg">{t('settings.save_changes', { defaultValue: 'Save Changes' })}</Button>
                            </div>
                          </form>
                        </Card>
                      )}

                      {/* Password change as Integration Settings */}
                      <Card className="p-6 border-0 ring-1 ring-slate-200 dark:ring-slate-800 bg-white dark:bg-slate-900">
                        <div className="flex items-center gap-2 mb-4">
                          <Lock className="h-4 w-4 text-amber-600" />
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">{t('settings.password_section')}</h3>
                        </div>
                        <form onSubmit={handleChangePassword} className="space-y-3">
                          <div className="space-y-1.5">
                            <label className={LABEL_CLASS}>{t('settings.current_password')}</label>
                            <input type="password" className={INPUT_CLASS} value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required />
                          </div>
                          <div className="space-y-1.5">
                            <label className={LABEL_CLASS}>{t('settings.new_password')}</label>
                            <input type="password" className={INPUT_CLASS} value={newPassword} onChange={e => setNewPassword(e.target.value)} required />
                          </div>
                          <div className="space-y-1.5">
                            <label className={LABEL_CLASS}>{t('settings.confirm_password')}</label>
                            <input type="password" className={INPUT_CLASS} value={confirmPasswordVal} onChange={e => setConfirmPasswordVal(e.target.value)} required />
                          </div>
                          <div className="pt-2">
                            <Button type="submit" className="rounded-lg">{t('settings.change_password')}</Button>
                          </div>
                        </form>
                      </Card>
                    </div>
                </div>
            )}
          </>
        )}

        {/* Modals */}
        <Modal isOpen={showAddUser} onClose={() => setShowAddUser(false)} title={t('users.modal.add_title')}>
            <form onSubmit={handleAddUser} className="space-y-4">
                <div className="space-y-2">
                    <label className={LABEL_CLASS}>{t('users.modal.name')}</label>
                    <input className={INPUT_CLASS} value={newUserName} onChange={e => setNewUserName(e.target.value)} required />
                </div>
                <div className="space-y-2">
                    <label className={LABEL_CLASS}>{t('users.modal.phone')}</label>
                    <input className={INPUT_CLASS} value={newUserPhone} onChange={e => setNewUserPhone(e.target.value)} required placeholder="+998..." />
                </div>
                {user.role === 'super_admin' && (
                    <div className="space-y-2">
                        <label className={LABEL_CLASS}>{t('users.modal.company')}</label>
                        <select className={INPUT_CLASS} value={newUserCompanyId} onChange={e => setNewUserCompanyId(e.target.value)} required>
                            <option value="">{t('common.select')}</option>
                            {companies.map(c => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                    </div>
                )}
                <div className="space-y-2">
                    <label className={LABEL_CLASS}>{t('users.modal.photo')}</label>
                    <input type="file" accept="image/*" className="text-sm dark:text-slate-300" onChange={e => setNewUserPhoto(e.target.files?.[0] || null)} />
                </div>
                <div className="flex justify-end gap-2 pt-4">
                    <Button type="button" variant="ghost" onClick={() => setShowAddUser(false)}>{t('users.modal.cancel')}</Button>
                    <Button type="submit">{t('users.modal.add')}</Button>
                </div>
            </form>
        </Modal>

        <Modal isOpen={!!editingUser} onClose={() => setEditingUser(null)} title={t('users.modal.edit_title')}>
             {editingUser && (
                <form onSubmit={handleUpdateUser} className="space-y-4">
                    <div className="space-y-2">
                        <label className={LABEL_CLASS}>{t('users.modal.name')}</label>
                        <input className={INPUT_CLASS} value={editUserName} onChange={e => setEditUserName(e.target.value)} required />
                    </div>
                    <div className="space-y-2">
                        <label className={LABEL_CLASS}>{t('users.modal.phone')}</label>
                        <input className={INPUT_CLASS} value={editUserPhone} onChange={e => setEditUserPhone(e.target.value)} required />
                    </div>
                    <div className="space-y-2">
                        <label className={LABEL_CLASS}>{t('users.modal.password')} <span className="text-xs text-slate-400">({t('common.optional')})</span></label>
                        <input type="text" className={INPUT_CLASS} value={editUserPassword} onChange={e => setEditUserPassword(e.target.value)} placeholder="••••" />
                    </div>
                    {editingUser.role !== 'worker' && (
                        <div className="space-y-2">
                            <label className={LABEL_CLASS}>{t('users.modal.role')}</label>
                            <select value={editUserRole} onChange={e => setEditUserRole(e.target.value)} className={INPUT_CLASS}>
                                <option value="company_admin">{t('users.roles.company_admin')}</option>
                                <option value="super_admin">{t('users.roles.super_admin')}</option>
                                <option value="worker">{t('users.roles.worker')}</option>
                            </select>
                        </div>
                    )}
                    <div className="space-y-2">
                        <label className={LABEL_CLASS}>{t('users.modal.new_photo')}</label>
                        <input type="file" accept="image/*" className="text-sm dark:text-slate-300" onChange={e => setEditUserPhoto(e.target.files?.[0] || null)} />
                    </div>
                    <div className="flex justify-end gap-2 pt-4">
                        <Button type="button" variant="ghost" onClick={() => setEditingUser(null)}>{t('users.modal.cancel')}</Button>
                        <Button type="submit">{t('users.modal.save')}</Button>
                    </div>
                </form>
             )}
        </Modal>

        <Modal isOpen={showAddCompany} onClose={() => setShowAddCompany(false)} title={t('companies.modal.add_title')}>
            <form onSubmit={handleAddCompany} className="space-y-4">
                <div className="space-y-2">
                    <label className={LABEL_CLASS}>{t('companies.modal.name')}</label>
                    <input className={INPUT_CLASS} value={newCompanyName} onChange={e => setNewCompanyName(e.target.value)} required />
                </div>
                <div className="space-y-2">
                    <label className={LABEL_CLASS}>{t('companies.modal.location')}</label>
                    <LocationSearch value={newCompanyLocation} onChange={(coords, name) => { setNewCompanyLocation(coords); setNewCompanyAddress(name); }} placeholder={t('common.search_address')} />
                </div>
                <div className="border-t dark:border-slate-700 pt-2 mt-2">
                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2 uppercase">{t('companies.modal.admin_section')}</p>
                    <div className="space-y-2">
                        <label className={LABEL_CLASS}>{t('companies.modal.admin_name')}</label>
                        <input className={INPUT_CLASS} value={newCompanyAdminName} onChange={e => setNewCompanyAdminName(e.target.value)} required />
                    </div>
                    <div className="space-y-2 mt-2">
                        <label className={LABEL_CLASS}>{t('companies.modal.admin_phone')}</label>
                        <input className={INPUT_CLASS} value={newCompanyAdminPhone} onChange={e => setNewCompanyAdminPhone(e.target.value)} required />
                    </div>
                </div>
                <div className="flex justify-end gap-2 pt-4">
                    <Button type="button" variant="ghost" onClick={() => setShowAddCompany(false)}>{t('companies.modal.cancel')}</Button>
                    <Button type="submit">{t('companies.modal.create')}</Button>
                </div>
            </form>
        </Modal>

        <Modal isOpen={!!editingCompany} onClose={() => setEditingCompany(null)} title={t('companies.modal.edit_title')}>
            <form onSubmit={handleUpdateCompany} className="space-y-4">
                <div className="space-y-2">
                    <label className={LABEL_CLASS}>{t('companies.modal.name')}</label>
                    <input className={INPUT_CLASS} value={editCompanyName} onChange={e => setEditCompanyName(e.target.value)} required />
                </div>
                <div className="space-y-2">
                    <label className={LABEL_CLASS}>{t('companies.modal.location')}</label>
                    <LocationSearch value={editCompanyLocation} onChange={(coords, name) => { setEditCompanyLocation(coords); setEditCompanyAddress(name); }} placeholder={t('common.search_address')} />
                </div>
                <div className="flex justify-end gap-2 pt-4">
                    <Button type="button" variant="ghost" onClick={() => setEditingCompany(null)}>{t('companies.modal.cancel')}</Button>
                    <Button type="submit">{t('companies.modal.update')}</Button>
                </div>
            </form>
        </Modal>

        <Modal isOpen={showAddOffice} onClose={() => setShowAddOffice(false)} title={t('offices.modal.add_title')}>
            <form onSubmit={handleAddOffice} className="space-y-4">
                <div className="space-y-2">
                    <label className={LABEL_CLASS}>{t('offices.modal.name')}</label>
                    <input className={INPUT_CLASS} value={newOfficeName} onChange={e => setNewOfficeName(e.target.value)} required />
                </div>
                <div className="space-y-2">
                    <label className={LABEL_CLASS}>{t('offices.modal.location')}</label>
                    <LocationPicker value={newOfficeLocation} onChange={(coords, name) => { setNewOfficeLocation(coords); setNewOfficeAddress(name); }} radius={newOfficeRadius} onRadiusChange={setNewOfficeRadius} />
                </div>
                <div className="flex justify-end gap-2 pt-4">
                    <Button type="button" variant="ghost" onClick={() => setShowAddOffice(false)}>{t('offices.modal.cancel')}</Button>
                    <Button type="submit">{t('offices.modal.save')}</Button>
                </div>
            </form>
        </Modal>

        {/* Edit Office Modal */}
        <Modal isOpen={!!editingOffice} onClose={() => setEditingOffice(null)} title={t('offices.modal.edit_title')}>
            <form onSubmit={handleUpdateOffice} className="space-y-4">
                <div className="space-y-2">
                    <label className={LABEL_CLASS}>{t('offices.modal.name')}</label>
                    <input className={INPUT_CLASS} value={editOfficeName} onChange={e => setEditOfficeName(e.target.value)} required />
                </div>
                <div className="space-y-2">
                    <label className={LABEL_CLASS}>{t('offices.modal.location')}</label>
                    <LocationPicker value={editOfficeLocation} onChange={(coords, name) => { setEditOfficeLocation(coords); setEditOfficeAddress(name); }} radius={editOfficeRadius} onRadiusChange={setEditOfficeRadius} />
                </div>
                <div className="flex justify-end gap-2 pt-4">
                    <Button type="button" variant="ghost" onClick={() => setEditingOffice(null)}>{t('offices.modal.cancel')}</Button>
                    <Button type="submit">{t('offices.modal.update')}</Button>
                </div>
            </form>
        </Modal>

        <EmployeeEditModal
          open={employeeModalOpen}
          user={employeeModalUser as any}
          companyId={user.company_id}
          onClose={() => { setEmployeeModalOpen(false); setEmployeeModalUser(null); }}
          onSaved={() => { fetchData(); }}
        />

        {/* Delete User Confirm */}
        <ConfirmDialog
          isOpen={deleteConfirm.open}
          onClose={() => setDeleteConfirm({ open: false, userId: null, userName: '' })}
          onConfirm={() => deleteConfirm.userId && handleDeleteUser(deleteConfirm.userId)}
          title={t('common.confirm_delete')}
          message={t('messages.delete_user_confirm', { name: deleteConfirm.userName })}
          confirmText={t('common.delete')}
          cancelText={t('users.modal.cancel')}
        />

        {/* Delete Office Confirm */}
        <ConfirmDialog
          isOpen={deleteOfficeConfirm.open}
          onClose={() => setDeleteOfficeConfirm({ open: false, officeId: null, officeName: '' })}
          onConfirm={() => deleteOfficeConfirm.officeId && handleDeleteOffice(deleteOfficeConfirm.officeId)}
          title={t('common.confirm_delete')}
          message={t('messages.delete_office_confirm', { name: deleteOfficeConfirm.officeName })}
          confirmText={t('common.delete')}
          cancelText={t('users.modal.cancel')}
        />

      </div>
    </div>
  );
}
