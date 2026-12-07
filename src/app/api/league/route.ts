import { currentUser } from '@/server/auth'
import { engine } from '@/server/engine'
import { json } from '@/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const [e, user] = await Promise.all([engine(), currentUser()])
  return json(e.league(user?.id ?? null))
}
