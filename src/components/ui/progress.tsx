import React from 'react';
import { clsx } from 'clsx';

interface ProgressProps {
  value: number; // 0 to 100
  className?: string;
  indicatorClassName?: string;
}

export function Progress({ value, className, indicatorClassName }: ProgressProps) {
  const clamped = Math.min(100, Math.max(0, value));

  return (
    <div
      className={clsx(
        'w-full bg-slate-100 rounded-full h-2 overflow-hidden',
        className
      )}
    >
      <div
        className={clsx(
          'h-full transition-all duration-300 rounded-full',
          clamped >= 90
            ? 'bg-rose-500'
            : clamped >= 75
            ? 'bg-amber-500'
            : 'bg-indigo-600',
          indicatorClassName
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
