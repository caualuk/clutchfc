import { blockedFor, clearAttempts, clientIp, findUserByEmail, recordAttempt, startSession, verifyPassword } from '@/server/auth'
import { fail, json, readBody } from '@/server/http'

export const runtime = 'nodejs'

const MAX_FAILS = 5

export async function POST(req: Request) {
  const b = await readBody<{ email: string; password: string }>(req)
  const email = String(b.email ?? '').trim().toLowerCase()
  // limite por e-mail e por IP: 5 erros em 15 min bloqueiam por 15 min
  const keys = [`login:${email}`, `login-ip:${await clientIp()}`]
  const wait = Math.max(blockedFor(keys[0], MAX_FAILS), blockedFor(keys[1], MAX_FAILS * 4))
  if (wait) return fail(`Muitas tentativas. Tente de novo em ${Math.ceil(wait / 60)} min.`, 429)
  const user = findUserByEmail(email)
  if (!user || !verifyPassword(String(b.password ?? ''), user.pass_hash)) {
    keys.forEach(recordAttempt)
    return fail('E-mail ou senha incorretos.', 401)
  }
  clearAttempts(keys[0])
  await startSession(user.id)
  return json({ ok: true })
}
