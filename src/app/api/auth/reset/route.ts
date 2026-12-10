import { consumeResetToken, endSessionsOf, passwordProblem, resetTokenUser, setPassword, startSession } from '@/server/auth'
import { fail, json, readBody } from '@/server/http'

export const runtime = 'nodejs'

/** confere se o link ainda vale (para a tela mostrar o formulário ou o aviso) */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get('token') ?? ''
  return json({ valid: !!token && resetTokenUser(token) !== null })
}

/** grava a nova senha, encerra todas as sessões antigas e entra */
export async function POST(req: Request) {
  const b = await readBody<{ token: string; password: string }>(req)
  const token = String(b.token ?? '')
  const userId = token ? resetTokenUser(token) : null
  if (!userId) return fail('Este link expirou ou já foi usado. Peça um novo.', 400)
  const problem = passwordProblem(String(b.password ?? ''))
  if (problem) return fail(problem)
  setPassword(userId, String(b.password))
  consumeResetToken(token)
  endSessionsOf(userId)
  await startSession(userId)
  return json({ ok: true })
}
