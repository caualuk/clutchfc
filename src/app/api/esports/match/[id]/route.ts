import { engine } from '@/server/engine'
import { getMatchDetail } from '@/server/esports'
import { fail, json } from '@/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** mapas e elencos de uma partida real do circuito */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await engine()
  const { id } = await ctx.params
  try {
    const d = await getMatchDetail(id)
    return d ? json(d) : fail('Detalhes indisponíveis para esta partida.', 404)
  } catch {
    return fail('Não foi possível consultar a partida agora.', 502)
  }
}
