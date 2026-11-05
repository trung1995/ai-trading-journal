'use client';

import { useSession } from '../lib/useSession';
import { supabase } from '../lib/supabase';

export function Nav() {
  const session = useSession();

  return (
    <nav style={{ display: 'flex', gap: 16, padding: 16 }}>
      <a href="/">Коуч</a>
      <a href="/plan">План</a>
      <a href="/diary">Дневник</a>
      <span style={{ marginLeft: 'auto' }}>
        {session ? (
          <>
            {session.user.email}
            <button onClick={() => supabase.auth.signOut()}>Выйти</button>
          </>
        ) : session === null ? (
          <a href="/login">Войти</a>
        ) : null}
      </span>
    </nav>
  )
}