import React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'destructive';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const variants = {
    default: "border-transparent bg-indigo-600 text-white hover:bg-indigo-600/80",
    secondary: "border-transparent bg-slate-100 text-slate-900 hover:bg-slate-100/80",
    outline: "text-slate-950 border-slate-200 hover:bg-slate-100",
    success: "border-transparent bg-emerald-50 text-emerald-700 hover:bg-emerald-50/80 ring-1 ring-inset ring-emerald-600/20",
    warning: "border-transparent bg-yellow-50 text-yellow-700 hover:bg-yellow-50/80 ring-1 ring-inset ring-yellow-600/20",
    destructive: "border-transparent bg-red-50 text-red-700 hover:bg-red-50/80 ring-1 ring-inset ring-red-600/20",
  };

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
