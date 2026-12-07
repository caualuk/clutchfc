import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { currentUser } from '@/server/auth'
import Login from '@/views/Login'

export const metadata: Metadata = { title: 'Entrar' }

export default async function Page() {
  if (await currentUser()) redirect('/app')
  return <Login mode="login" />
}
