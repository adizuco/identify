"use client";
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Lock, Smartphone, ArrowRight, Loader2 } from 'lucide-react';

import { useTranslation } from 'react-i18next';
import { ModeToggle, LanguageToggle } from './ui/SettingsToggles';

export default function Login({ onLogin }: { onLogin: (user: any) => void }) {
  const { t } = useTranslation();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    try {
        // Simple verification matching existing python logic
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('phone_number', phone)
          .eq('password', password)
          .maybeSingle();

        if (error) throw error;

        if (!data) {
          setError('Telefon raqam yoki parol xato!');
        } else {
          onLogin(data);
        }
    } catch (err: any) {
        setError(err.message || 'Xatolik yuz berdi');
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f0f2f5] dark:bg-slate-950 p-4 transition-colors">
      <div className="absolute top-4 right-4 flex gap-2">
         <LanguageToggle />
         <ModeToggle />
      </div>

      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xl shadow-indigo-200 dark:shadow-none">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">{t('login.title')}</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{t('login.subtitle')}</p>
      </div>

      <Card className="w-full max-w-sm overflow-hidden p-8 shadow-xl ring-1 ring-slate-200 dark:ring-slate-800 animate-in fade-in zoom-in-95 duration-300">
        <form onSubmit={handleLogin} className="space-y-5">
          {error && (
            <div className="rounded-md bg-red-50 dark:bg-red-900/20 p-3 text-sm text-red-600 dark:text-red-400 ring-1 ring-inset ring-red-600/10 animate-in slide-in-from-top-2">
              {error}
            </div>
          )}
          
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 text-slate-700 dark:text-slate-300">
              {t('login.phone')}
            </label>
            <div className="relative">
              <Smartphone className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input 
                type="text" 
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="flex h-10 w-full rounded-md border border-slate-200 bg-[#fafbfc] px-3 py-2 pl-9 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-all dark:bg-slate-950 dark:border-slate-800 dark:text-white"
                placeholder="+998901234567"
                required
              />
            </div>
          </div>
          
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 text-slate-700 dark:text-slate-300">
              {t('login.password')}
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="flex h-10 w-full rounded-md border border-slate-200 bg-[#fafbfc] px-3 py-2 pl-9 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-all dark:bg-slate-950 dark:border-slate-800 dark:text-white"
                required
                placeholder="••••••••"
              />
            </div>
          </div>
          
          <Button 
            type="submit" 
            disabled={loading}
            className="w-full gap-2 font-semibold shadow-indigo-200 dark:shadow-none"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('login.checking')}
              </>
            ) : (
              <>
                {t('login.button')}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </form>
      </Card>
      
      <p className="mt-8 text-center text-xs text-slate-400">
        &copy; {new Date().getFullYear()} {t('login.footer')}
      </p>
    </div>
  );
}
