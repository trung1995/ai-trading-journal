'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const ctaCls = 'h-11 rounded-xl px-5 text-[15px]';

// The landing page is static; only this button needs the session.
export function TryDemoButton() {
  const router = useRouter();
  const session = useSession();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  // A signed-in visitor (real or demo) goes straight to the journal, without a second sandbox.
  if (session) {
    return (
      <Link href="/diary" className={cn(buttonVariants(), ctaCls)}>
        Open your journal
      </Link>
    );
  }

  async function start() {
    if (pending) return;
    setPending(true);
    setFailed(false);
    const { error } = await supabase.auth.signInAnonymously();
    if (error) {
      setFailed(true);
      setPending(false);
      return;
    }
    // The API seeds the sandbox on the first request from the diary.
    router.push('/diary');
  }

  return (
    <div className="flex flex-col items-center gap-1.5">
      <Button onClick={start} disabled={pending || session === undefined} className={ctaCls}>
        {pending ? 'Starting…' : 'Try the demo'}
      </Button>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          Couldn&apos;t start the demo. Please try again.
        </p>
      )}
    </div>
  );
}