import { findUserByEmail, startSession, verifyPassword } from '@/server/auth'
import { fail, json, readBody } from '@/server/http'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const b = await readBody<{ email: string; password: string }>(req)
  const user = findUserByEmail(String(b.email ?? '').trim())
  if (!user || !verifyPassword(String(b.password ?? ''), user.pass_hash)) return fail('E-mail ou senha incorretos.', 401)
  await startSession(user.id)
  return json({ ok: true })
}
