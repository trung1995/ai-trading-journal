'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { useSession } from '@/lib/useSession';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [error, setError] = useState<string | null>(null);

  const session = useSession();

  useEffect(() => {
    if (session) router.replace('/')
  }, [session, router])

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const { error } = mode === 'signin'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });

    if (error) {
      setError(error.message);
    } else {
      router.replace('/');
    }
  }

  if (session !== null) return null;

  return (
    <main style={{ maxWidth: 360, margin: '40px auto'}}>
      <h1>{mode === 'signin' ? 'Вход' : 'Регистрация'}</h1>
      <form onSubmit={submit} style={{ display: 'grid', gap: 8 }}>
        <input type="email" placeholder="Почта" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" placeholder="Пароль" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        {error && <p style={{ color: 'crimson' }}>{error}</p>}
        <button type="submit">{mode === 'signin' ? 'Войти' : 'Зарегистрироваться'}</button>
      </form>
      <button onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')} style={{ marginTop: 12 }}>
        {mode === 'signin' ? 'Нет аккаунта? Регистрация' : 'Уже есть аккаунт? Вход'}
      </button>
    </main>
  )
}