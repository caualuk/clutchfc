import { communities, friends } from '@/server/social'
import { withUser } from '@/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** amigos, pedidos pendentes e comunidades do técnico logado */
export async function GET() {
  return withUser(async (user) => {
    const [f, c] = await Promise.all([friends(user.id), communities(user.id)])
    return { ...f, communities: c }
  })
}
