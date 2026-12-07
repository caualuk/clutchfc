import { redirect } from 'next/navigation'
import { currentUser } from '@/server/auth'
import { engine, getTeam } from '@/server/engine'
import { GameProvider } from '@/store/GameProvider'
import AppShell from '@/views/app/Layout'

/** Área logada: valida a sessão no servidor e entrega o estado inicial ao cliente. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser()
  if (!user) redirect('/login')
  const e = await engine()
  return (
    <GameProvider initial={{ user, team: getTeam(user.id), world: e.publicWorld() }}>
      <AppShell>{children}</AppShell>
    </GameProvider>
  )
}
