import { blockedFor, clientIp, createUser, findUserByEmail, passwordProblem, recordAttempt, startSession, validEmail } from '@/server/auth'
import { engine, getTeam } from '@/server/engine'
import { fail, json, readBody } from '@/server/http'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const b = await readBody<{ name: string; club: string; email: string; password: string }>(req)
  const email = String(b.email ?? '').trim().toLowerCase()
  const password = String(b.password ?? '')
  const name = String(b.name ?? '').trim().replace(/\s+/g, ' ') || email.split('@')[0]
  const club = String(b.club ?? '').trim().replace(/\s+/g, ' ') || `${name} FC`
  const ipKey = `signup-ip:${await clientIp()}`
  if (blockedFor(ipKey, 10)) return fail('Muitas contas criadas daqui. Tente de novo mais tarde.', 429)
  if (!validEmail(email)) return fail('Digite um e-mail válido.')
  const problem = passwordProblem(password)
  if (problem) return fail(problem)
  if (name.length > 40 || club.length > 40) return fail('Nome e clube têm no máximo 40 caracteres.')
  if (findUserByEmail(email)) return fail('Já existe uma conta com esse e-mail.', 409)
  await engine()
  const id = createUser({ name, email, club, password })
  recordAttempt(ipKey)
  getTeam(id)
  await startSession(id)
  return json({ ok: true })
}
