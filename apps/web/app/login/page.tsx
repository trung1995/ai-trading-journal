'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { TrendingUp } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n';
import { isAuthError } from '@/lib/authErrors';

type Mode = 'signin' | 'signup';

function LoginForm() {
  const router = useRouter();
  const session = useSession();
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const searchParams = useSearchParams();
  const reason = searchParams.get('error');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState<string | null>(() => (isAuthError(reason) ? t.auth.errors[reason] : null));

  useEffect(() => {
    if (session) router.replace('/diary');
  }, [session, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) setError(error.message);
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { invite_code: inviteCode.trim() } },
      });
      if (error) setError(isAuthError(error.message) ? t.auth.errors[error.message] : error.message);
      else if (!data.session) setInfo(t.auth.checkEmail);
    } finally {
      setSubmitting(false);
    }
  }

  // An anonymous Supabase user: the API seeds a sandbox on the first request.
  async function tryDemo() {
    if (submitting) return;
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInAnonymously();
      if (error) setError(t.auth.demoFailed);
      // On success the session effect above redirects to the diary.
    } finally {
      setSubmitting(false);
    }
  }


  function switchMode() {
    setMode((m) => (m === 'signin' ? 'signup' : 'signin'));
    setError(null);
    setInfo(null);
  }

  if (session !== null) return null;

  const signin = mode === 'signin';
  const labelCls = 'flex flex-col gap-1.5 text-[13px] font-medium';

  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="flex w-full max-w-[380px] flex-col gap-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <TrendingUp className="size-6" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold tracking-tight">{signin ? t.auth.signInTitle : t.auth.signUpTitle}</h1>
            <p className="text-sm text-muted-foreground">{t.app.tagline}</p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Button type="button" onClick={tryDemo} disabled={submitting} className="h-11 rounded-xl">
            {t.auth.tryDemo}
          </Button>
          <p className="text-center text-[13px] text-muted-foreground">{t.auth.tryDemoHint}</p>
        </div>

        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          {t.auth.or}
          <span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={submit} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
          <label className={labelCls}>
            {t.auth.email}
            <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" />
          </label>
          <label className={labelCls}>
            {t.auth.password}
            <Input
              type="password"
              autoComplete={signin ? 'current-password' : 'new-password'}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11"
            />
          </label>

          {!signin && (
            <label className={labelCls}>
              {t.auth.inviteCode}
              <Input
                required
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                className="h-11"
              />
              <span className="text-[12px] font-normal text-muted-foreground">{t.auth.inviteHint}</span>
            </label>
          )}

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {info && <p role="status" className="rounded-lg bg-accent px-3 py-2 text-sm text-accent-foreground">{info}</p>}

          <Button type="submit" disabled={submitting} className="h-11 rounded-xl">
            {submitting ? t.auth.wait : signin ? t.auth.signIn : t.auth.signUp}
          </Button>
        </form>

        <button type="button" onClick={switchMode} className="text-sm font-medium text-primary hover:underline">
          {signin ? t.auth.toSignUp : t.auth.toSignIn}
        </button>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}