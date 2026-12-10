import { changeEmail } from '@/server/account'
import { readBody, withUser } from '@/server/http'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const body = await readBody<{ email: string; password: string }>(req)
  return withUser(async (u) => changeEmail(u.id, body))
}
