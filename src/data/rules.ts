/** Regras de pontuação e formatação usadas no cliente e no servidor. */
import { CAPTAIN_MULT, type Player } from './game'

export const round2 = (n: number) => Math.round(n * 100) / 100

export function lineupScore(ids: string[], captain: string | null, points: Record<string, number>) {
  return round2(ids.reduce((s, id) => s + (points[id] ?? 0) * (id === captain ? CAPTAIN_MULT : 1), 0))
}

export function minToValorize(p: Player) {
  return round2(p.avg * 0.85)
}

export const fmt = (n: number, d = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
export const signed = (n: number) => `${n > 0 ? '+' : ''}${fmt(n)}`
