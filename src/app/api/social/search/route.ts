import { searchUsers } from '@/server/social'
import { withUser } from '@/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get('q') ?? ''
  return withUser((user) => searchUsers(user.id, q))
}
