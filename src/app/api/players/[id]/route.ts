import { playerById } from '@/data/game'
import type { PlayerDetail } from '@/data/types'
import { db } from '@/server/db'
import { engine } from '@/server/engine'
import { getPlayerStats } from '@/server/esports'
import { fail, json } from '@/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await engine()
  const { id } = await ctx.params
  if (!playerById(id)) return fail('Jogador não encontrado.', 404)
  const fantasy = db().prepare('SELECT rodada, pts FROM player_rounds WHERE player_id = ? ORDER BY rodada DESC LIMIT 12').all(id) as { rodada: number; pts: number }[]
  const { stats, note } = await getPlayerStats(id)
  const body: PlayerDetail = { playerId: id, fantasy: fantasy.reverse(), stats, statsNote: note }
  return json(body)
}
