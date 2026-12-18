'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, ListChecks, LogOut, Settings, TrendingUp, type LucideIcon } from 'lucide-react';
import { useSession } from '@/lib/useSession';
import { supabase } from '@/lib/supabase';
import { useI18n, type Messages } from '@/lib/i18n';
import { cn } from '@/lib/utils';

type NavItem = { href: string; label: keyof Messages['nav']; icon: LucideIcon };

const NAV: readonly NavItem[] = [
  { href: '/diary', label: 'diary', icon: BookOpen },
  { href: '/plan', label: 'plan', icon: ListChecks },
];

const SETTINGS: NavItem = { href: '/settings', label: 'settings', icon: Settings };

function NavLink({ item, active, text }: { item: NavItem; active: boolean; text: string }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-11 items-center gap-1.5 whitespace-nowrap rounded-xl px-2 text-[13px] font-medium transition-colors md:gap-2.5 md:px-3 md:text-sm',
        active ? 'bg-accent font-semibold text-accent-foreground' : 'hover:bg-muted',
      )}
    >
      <Icon className="size-[18px]" />
      {text}
    </Link>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const session = useSession();
  const { t } = useI18n();

  return (
    <aside className="flex items-center gap-3 border-b border-border bg-card px-4 py-3 md:sticky md:top-0 md:h-dvh md:flex-col md:items-stretch md:gap-6 md:border-b-0 md:border-r md:py-6">
      <div className="flex items-center gap-2.5 px-2">
        <div className="flex size-8 items-center justify-center rounded-[10px] bg-primary text-primary-foreground">
          <TrendingUp className="size-[18px]" />
        </div>
        <span className="hidden text-[15px] font-semibold md:inline">{t.app.name}</span>
      </div>

      <nav aria-label={t.nav.sections} className="flex gap-0.5 md:flex-col md:gap-1">
        {NAV.map((item) => (
          <NavLink key={item.href} item={item} active={pathname.startsWith(item.href)} text={t.nav[item.label]} />
        ))}
        {/* On wide screens settings sit at the bottom, next to the account. */}
        <div className="md:hidden">
          <NavLink item={SETTINGS} active={pathname.startsWith(SETTINGS.href)} text={t.nav.settings} />
        </div>
      </nav>

      {session && (
        <div className="mt-auto hidden flex-col gap-2 md:flex">
          <div className="hidden md:block">
            <NavLink item={SETTINGS} active={pathname.startsWith(SETTINGS.href)} text={t.nav.settings} />
          </div>
          <span className="truncate px-2 text-xs text-muted-foreground">
            {session.user.is_anonymous ? t.demo.visitor : session.user.email}
          </span>
          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            className="flex items-center gap-2 px-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <LogOut className="size-4" /> {t.nav.signOut}
          </button>
        </div>
      )}
    </aside>
  );
}
