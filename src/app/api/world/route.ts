import { engine } from '@/server/engine'
import { json } from '@/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  return json((await engine()).publicWorld())
}
