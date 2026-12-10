import { engine } from '@/server/engine'
import { realStats } from '@/server/draft5'
import { fail, json } from '@/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** K/A/D, ADR, KAST e rating reais por jogador e por mapa (fonte: DRAFT5) */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await engine()
  const id = Number((await ctx.params).id)
  if (!Number.isInteger(id) || id <= 0) return fail('Partida inválida.', 400)
  return json({ stats: await realStats(id) })
}
