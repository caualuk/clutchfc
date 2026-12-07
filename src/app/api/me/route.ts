import { engine, getTeam } from '@/server/engine'
import { withUser } from '@/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  return withUser(async (user) => {
    await engine()
    return { user, team: getTeam(user.id) }
  })
}
