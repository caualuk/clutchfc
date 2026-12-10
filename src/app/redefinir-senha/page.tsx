import { Suspense } from 'react'
import type { Metadata } from 'next'
import { platformStats } from '@/server/account'
import Login from '@/views/Login'

export const metadata: Metadata = { title: 'Nova senha' }
export const dynamic = 'force-dynamic'

export default async function Page() {
  return (
    <Suspense>
      <Login mode="reset" stats={await platformStats()} />
    </Suspense>
  )
}
