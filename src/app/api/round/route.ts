import { engine } from '@/server/engine'
import { readBody, withUser } from '@/server/http'

export const runtime = 'nodejs'

/** controles manuais da rodada (podem ser desligados com ALLOW_DEMO_CONTROLS=false) */
export async function POST(req: Request) {
  const b = await readBody<{ action: 'start' | 'finish' | 'next' }>(req)
  return withUser(async () => {
    const e = await engine()
    if (b.action === 'start' || b.action === 'finish' || b.action === 'next') e.control(b.action)
    return e.publicWorld()
  })
}
