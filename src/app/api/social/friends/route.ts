import { friendAction, friends } from '@/server/social'
import { readBody, withUser } from '@/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** pedir, aceitar, recusar, cancelar ou desfazer amizade */
export async function POST(req: Request) {
  const body = await readBody<{ action: string; userId: number }>(req)
  return withUser(async (user) => {
    friendAction(user.id, String(body.action ?? ''), Number(body.userId))
    return friends(user.id)
  })
}
