import { engine } from '@/server/engine'
import { readBody, withUser } from '@/server/http'

export const runtime = 'nodejs'

/** controles de demonstração (podem ser desligados com ALLOW_DEMO_CONTROLS=false) */
export async function POST(req: Request) {
  const b = await readBody<{ action: 'start' | 'finish' | 'next' | 'speed'; speed: number }>(req)
  return withUser(async () => {
    const e = await engine()
    if (b.action === 'speed') e.setSpeed(Number(b.speed) || 1)
    else if (b.action) e.control(b.action)
    return e.publicWorld()
  })
}
