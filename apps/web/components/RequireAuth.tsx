'use client'

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "@/lib/useSession"

export function RequireAuth({ children}: { children: React.ReactNode }) {
  const session = useSession();
  const router = useRouter();

  useEffect(() => {
    if (session === null) router.replace('/login');
  }, [session, router])

  if (session === undefined) return <p style={{padding: 16}}>Загрузка...</p>
  if (session === null) return null;
  return <>{children}</>
}