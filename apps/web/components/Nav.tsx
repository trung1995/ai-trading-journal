'use client';

import Link from 'next/link';
import { useSession } from '../lib/useSession';
import { supabase } from '../lib/supabase';

export function Nav() {
  const session = useSession();

  return (
    <nav style={{ display: 'flex', gap: 16, padding: 16 }}>
      <Link href="/">Коуч</Link>
      <Link href="/plan">План</Link>
      <Link href="/diary">Дневник</Link>
      <span style={{ marginLeft: 'auto' }}>
        {session ? (
          <>
            {session.user.email}
            <button onClick={() => supabase.auth.signOut()}>Выйти</button>
          </>
        ) : session === null ? (
          <Link href="/login">Войти</Link>
        ) : null}
      </span>
    </nav>
  )
}