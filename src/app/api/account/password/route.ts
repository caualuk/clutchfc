import { changePassword } from '@/server/account'
import { readBody, withUser } from '@/server/http'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const body = await readBody<{ current: string; next: string }>(req)
  return withUser((u) => changePassword(u.id, body))
}
