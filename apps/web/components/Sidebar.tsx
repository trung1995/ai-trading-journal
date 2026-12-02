'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, ListChecks, LogOut, TrendingUp, type LucideIcon } from 'lucide-react';
import { useSession } from '@/lib/useSession';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV: readonly NavItem[] = [
  { href: '/diary', label: 'Дневник', icon: BookOpen },
  { href: '/plan', label: 'План', icon: ListChecks },
];

export function Sidebar() {
  const pathname = usePathname();
  const session = useSession();

  return (
    <aside className="flex flex-col gap-6 border-b border-border bg-card px-4 py-6 md:sticky md:top-0 md:h-dvh md:border-b-0 md:border-r">
      <div className="flex items-center gap-2.5 px-2">
        <div className="flex size-8 items-center justify-center rounded-[10px] bg-primary text-primary-foreground">
          <TrendingUp className="size-[18px]" />
        </div>
        <span className="text-[15px] font-semibold">Торговый дневник</span>
      </div>

      <nav aria-label="Разделы" className="flex gap-1 md:flex-col">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors',
                active ? 'bg-accent font-semibold text-accent-foreground' : 'hover:bg-muted',
              )}
            >
              <Icon className="size-[18px]" />
              {label}
            </Link>
          );
        })}
      </nav>

      {session && (
        <div className="mt-auto flex flex-col gap-2 px-2">
          <span className="truncate text-xs text-muted-foreground">{session.user.email}</span>
          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <LogOut className="size-4" /> Выйти
          </button>
        </div>
      )}
    </aside>
  );
}