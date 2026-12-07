import { PLAYERS, TEAMS, catalogSource } from '@/data/game'
import { engine } from '@/server/engine'
import { json } from '@/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  await engine()
  return json({ source: catalogSource(), teams: TEAMS, players: PLAYERS })
}
