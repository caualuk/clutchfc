import { useEffect, useRef, useState } from 'react'
import { FORMATIONS, PLAYERS, SCOUTS, type Formation, type Scout } from '../../data/game'

/** escalação de vitrine: melhor jogador disponível por função */
export function demoLineupFor(f: Formation): Record<string, string> {
  const used = new Set<string>()
  const out: Record<string, string> = {}
  for (const s of f.slots) {
    const p = PLAYERS.filter((x) => x.role === s.role && !used.has(x.id)).sort((a, b) => b.avg - a.avg)[0]
    if (!p) continue
    used.add(p.id)
    out[s.key] = p.id
  }
  return out
}

export const DEMO_FORMATION = FORMATIONS[0]
/** escalação de vitrine com o catálogo atual (real ou demonstração) */
export const getDemoLineup = () => demoLineupFor(DEMO_FORMATION)

/** variação fictícia (estável) usada para ensinar valorização */
export function demoVariation(id: string) {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0
  return +(((Math.abs(h) % 600) / 100 - 1.6).toFixed(2))
}

/** animação ilustrativa da vitrine da landing (não é usada no jogo): rounds e mapas a cada ~1s */
export function useDemoLive(ids: string[], active = true, captain?: string) {
  const [points, setPoints] = useState<Record<string, number>>({})
  const [pulses, setPulses] = useState<Record<string, { delta: number; n: number }>>({})
  const n = useRef(0)
  const key = ids.join(',')
  useEffect(() => {
    if (!active) return
    const list = key.split(',')
    const t = setInterval(() => {
      n.current++
      const id = list[Math.floor(Math.random() * list.length)]
      const pool: Scout[] = ['RW', 'RW', 'RW', 'RL', 'RW', 'HW', 'RL', 'MW']
      const s = pool[Math.floor(Math.random() * pool.length)]
      const d = SCOUTS[s].pts
      setPoints((p) => ({ ...p, [id]: +((p[id] ?? 0) + d).toFixed(2) }))
      setPulses({ [id]: { delta: id === captain ? +(d * 1.5).toFixed(2) : d, n: n.current } })
    }, 1100)
    return () => clearInterval(t)
  }, [key, active, captain])
  const total = ids.reduce((s, id) => s + (points[id] ?? 0) * (id === captain ? 1.5 : 1), 0)
  return { points, pulses, total }
}
