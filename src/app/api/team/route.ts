import { engine, type TeamAction } from '@/server/engine'
import { readBody, withUser } from '@/server/http'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const action = (await readBody<TeamAction>(req)) as TeamAction
  return withUser(async (user) => {
    const e = await engine()
    return { team: e.teamAction(user.id, action) }
  })
}
