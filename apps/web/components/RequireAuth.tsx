'use client'

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "@/lib/useSession"
import { useI18n } from "@/lib/i18n"

export function RequireAuth({ children}: { children: React.ReactNode }) {
  const session = useSession();
  const router = useRouter();
  const { t } = useI18n();

  useEffect(() => {
    if (session === null) router.replace('/login');
  }, [session, router])

  if (session === undefined) return <p style={{padding: 16}}>{t.common.loading}</p>
  if (session === null) return null;
  return <>{children}</>
}