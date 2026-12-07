import { createUser, findUserByEmail, startSession } from '@/server/auth'
import { engine, getTeam } from '@/server/engine'
import { fail, json, readBody } from '@/server/http'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const b = await readBody<{ name: string; club: string; email: string; password: string }>(req)
  const email = String(b.email ?? '').trim().toLowerCase()
  const password = String(b.password ?? '')
  const name = String(b.name ?? '').trim() || email.split('@')[0]
  const club = String(b.club ?? '').trim() || `${name} FC`
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail('Digite um e-mail válido.')
  if (password.length < 6) return fail('A senha precisa ter pelo menos 6 caracteres.')
  if (name.length > 40 || club.length > 40) return fail('Nome e clube têm no máximo 40 caracteres.')
  if (findUserByEmail(email)) return fail('Já existe uma conta com esse e-mail.', 409)
  await engine()
  const id = createUser({ name, email, club, password })
  getTeam(id)
  await startSession(id)
  return json({ ok: true })
}
