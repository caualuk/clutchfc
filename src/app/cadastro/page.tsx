import { Suspense } from 'react'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { currentUser } from '@/server/auth'
import { platformStats } from '@/server/account'
import Login from '@/views/Login'

export const metadata: Metadata = { title: 'Criar conta' }
export const dynamic = 'force-dynamic'

export default async function Page() {
  if (await currentUser()) redirect('/app')
  return (
    <Suspense>
      <Login mode="signup" stats={await platformStats()} />
    </Suspense>
  )
}
