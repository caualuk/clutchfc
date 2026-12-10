/** Regras de pontuação e formatação usadas no cliente e no servidor. */
import { CAPTAIN_MULT, SCOUTS, type Player, type Scout } from './game'
import type { Match } from './types'

export const round2 = (n: number) => Math.round(n * 100) / 100

export function lineupScore(ids: string[], captain: string | null, points: Record<string, number>) {
  return round2(ids.reduce((s, id) => s + (points[id] ?? 0) * (id === captain ? CAPTAIN_MULT : 1), 0))
}

export function minToValorize(p: Player) {
  return round2(p.avg * 0.85)
}

/** variação de preço pelo desempenho na partida (limitada a -2,50 / +3,00) */
export function priceDelta(p: Player, pts: number) {
  return round2(Math.max(-2.5, Math.min(3, (pts - minToValorize(p)) * 0.14)))
}

export const fmt = (n: number, d = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
export const signed = (n: number) => `${n > 0 ? '+' : ''}${fmt(n)}`

/** odd mínima para a vitória contar como zebra */
export const UPSET_ODD = 2.2

/**
 * Scouts reais de um lado da partida, a partir dos mapas/rounds das fontes.
 * Halves só contam quando terminam (12 rounds no regulamentar, 3 na prorrogação) ou quando o mapa acaba.
 */
export function matchScouts(m: Match, side: 'a' | 'b'): Partial<Record<Scout, number>> {
  const me = side === 'a' ? 0 : 1
  const out: Partial<Record<Scout, number>> = {}
  const add = (s: Scout, n = 1) => n && (out[s] = (out[s] ?? 0) + n)
  for (const map of m.maps) {
    if (map.status !== 'live' && map.status !== 'finished') continue
    // fontes divergem sobre este mapa: nada dele pontua até baterem
    if (map.disputed) continue
    const mine = me === 0 ? map.a : map.b
    const theirs = me === 0 ? map.b : map.a
    add('RW', mine)
    add('RL', theirs)
    map.halves.forEach(([x, y], i) => {
      const complete = (map.status === 'finished' && !map.partial) || x + y >= (i < 2 ? 12 : 3)
      const [hm, ht] = me === 0 ? [x, y] : [y, x]
      if (complete && hm > ht) add('HW')
    })
    if (map.status === 'finished') {
      const winner = map.winner ?? (map.a > map.b ? 'a' : map.b > map.a ? 'b' : null)
      if (winner) add(winner === side ? 'MW' : 'ML')
    }
  }
  if (m.status === 'finished' && !m.conflict) {
    const won = me === 0 ? m.mapsA > m.mapsB : m.mapsB > m.mapsA
    if (won) {
      add('SW')
      if ((me === 0 ? m.oddA : m.oddB) >= UPSET_ODD) add('ZB')
    }
  }
  return out
}

export const scoutPoints = (s: Partial<Record<Scout, number>>) =>
  round2(Object.entries(s).reduce((t, [k, n]) => t + SCOUTS[k as Scout].pts * (n ?? 0), 0))
