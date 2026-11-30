'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';
import { BreadcrumbItem } from '@/types';

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
}

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  if (!items || items.length === 0) return null;

  return (
    <nav className="flex items-center text-sm font-medium text-slate-500 overflow-x-auto whitespace-nowrap py-2">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        const href = item.id ? `/dashboard/klasor/${item.id}` : '/dashboard';

        return (
          <div key={item.id || 'root'} className="flex items-center">
            {index > 0 && <ChevronRight className="w-4 h-4 mx-2 text-slate-400 shrink-0" />}

            {isLast ? (
              <span className="text-slate-900 font-semibold truncate max-w-[200px]">
                {index === 0 ? (
                  <span className="flex items-center gap-1.5">
                    <Home className="w-4 h-4 text-indigo-600" />
                    <span>{item.name}</span>
                  </span>
                ) : (
                  item.name
                )}
              </span>
            ) : (
              <Link
                href={href}
                className="hover:text-indigo-600 transition-colors flex items-center gap-1.5 truncate max-w-[160px]"
              >
                {index === 0 && <Home className="w-4 h-4 text-slate-400 hover:text-indigo-600" />}
                <span>{item.name}</span>
              </Link>
            )}
          </div>
        );
      })}
    </nav>
  );
}
