import { engine } from '@/server/engine'
import { getEsports } from '@/server/esports'
import { json } from '@/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  await engine()
  return json(await getEsports())
}
