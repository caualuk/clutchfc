import { engine } from '@/server/engine'
import type { TickPayload, WorldPublic } from '@/data/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Server-Sent Events: estado da rodada em tempo real para todos os técnicos */
export async function GET(req: Request) {
  const e = await engine()
  const encoder = new TextEncoder()
  let cleanup = () => {}

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`))
        } catch {
          cleanup()
        }
      }
      const onWorld = (w: WorldPublic) => send('world', w)
      const onTick = (t: TickPayload) => send('tick', t)
      e.events.on('world', onWorld)
      e.events.on('tick', onTick)
      const ping = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': ping\n\n'))
        } catch {
          cleanup()
        }
      }, 15_000)
      cleanup = () => {
        clearInterval(ping)
        e.events.off('world', onWorld)
        e.events.off('tick', onTick)
      }
      req.signal.addEventListener('abort', () => {
        cleanup()
        try {
          controller.close()
        } catch {}
      })
      send('world', e.publicWorld())
    },
    cancel() {
      cleanup()
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
}
