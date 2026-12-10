import { upgradeGuest } from '@/server/account'
import { readBody, withUser } from '@/server/http'

export const runtime = 'nodejs'

/** convidado → conta completa (mantém time, pontos e amigos) */
export async function POST(req: Request) {
  const body = await readBody<{ email: string; password: string; name: string; club: string }>(req)
  return withUser(async (u) => upgradeGuest(u.id, body))
}
