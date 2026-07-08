"use client";
import { useState, useEffect } from 'react';
import Login from '@/components/Login';
import Dashboard from '@/components/Dashboard';
import { ToastProvider } from '@/components/ui/Toast';
import { supabase } from '@/lib/supabase';

export default function DashboardPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem('faceid_user');
    if (!savedUser) {
      setLoading(false);
      return;
    }
    const cached = JSON.parse(savedUser);
    setUser(cached);
    // Refresh from DB so new columns (base_salary, dept, position) populate
    (async () => {
      try {
        const { data } = await supabase.from('users').select('*').eq('id', cached.id).maybeSingle();
        if (data) {
          setUser(data);
          localStorage.setItem('faceid_user', JSON.stringify(data));
        }
      } catch {}
      setLoading(false);
    })();
  }, []);

  const handleLogin = (userData: any) => {
    setUser(userData);
    localStorage.setItem('faceid_user', JSON.stringify(userData));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('faceid_user');
  };

  if (loading) return <div className="flex h-screen items-center justify-center text-gray-500">Yuklanmoqda...</div>;

  return (
    <ToastProvider>
      {!user ? (
        <Login onLogin={handleLogin} />
      ) : (
        <Dashboard user={user} onLogout={handleLogout} />
      )}
    </ToastProvider>
  );
}
