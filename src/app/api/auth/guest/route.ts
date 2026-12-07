import { randomBytes } from 'node:crypto'
import { createUser, startSession } from '@/server/auth'
import { engine, getTeam } from '@/server/engine'
import { json } from '@/server/http'

export const runtime = 'nodejs'

/** conta de convidado: entra sem cadastro (útil para testar a plataforma) */
export async function POST() {
  await engine()
  const tag = randomBytes(3).toString('hex')
  const id = createUser({ name: `Convidado ${tag.slice(0, 4)}`, email: `guest-${tag}@clutchfc.local`, club: `Five ${tag.slice(0, 4).toUpperCase()}`, password: null, guest: true })
  getTeam(id)
  await startSession(id)
  return json({ ok: true })
}
