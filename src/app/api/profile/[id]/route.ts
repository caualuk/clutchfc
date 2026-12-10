import { GameError } from '@/server/engine'
import { profile } from '@/server/social'
import { withUser } from '@/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** perfil público de um técnico ("me" = o próprio) */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  return withUser(async (user) => {
    const target = id === 'me' ? user.id : Number(id)
    const p = Number.isInteger(target) ? await profile(user.id, target) : null
    if (!p) throw new GameError('Técnico não encontrado.')
    return p
  })
}
