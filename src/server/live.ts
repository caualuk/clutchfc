import 'server-only'
import type { FeedItem, LiveMap, Match } from '@/data/types'
import { sameTeam } from './catalog'
import { hasPandaScore, ps, type PSMatch } from './pandascore'

/**
 * Estado real das partidas da rodada, via PandaScore (API com token).
 * O plano gratuito traz status da série, placar de mapas e o vencedor de cada mapa
 * logo após o fim do mapa. Placar de rounds e estatísticas por jogador exigem
 * planos pagos (Historical/Live) — ver docs/SOURCES.md. Nada é estimado: o que a
 * fonte não informa fica sem valor.
 */

/** sem nenhuma informação depois disso, a partida é anulada (adiada/cancelada) */
const VOID_AFTER_MS = 14 * 3600_000

const same = (x: string, y: string) => sameTeam(x, y) || sameTeam(y, x)
/** id da PandaScore do time do catálogo ("ps-123") */
const psTeamId = (id: string) => (/^ps-\d+$/.test(id) ? Number(id.slice(3)) : null)

function psFor(m: Match, names: [string, string], list: PSMatch[]): { p: PSMatch; swapped: boolean } | null {
  for (const p of list) {
    const opp = p.opponents.map((o) => o.opponent)
    if (opp.length !== 2) continue
    const ids = [psTeamId(m.a), psTeamId(m.b)]
    const byId = m.meta?.extId === p.id || (ids[0] !== null && ids[1] !== null && opp.some((o) => o.id === ids[0]) && opp.some((o) => o.id === ids[1]))
    const direct = same(names[0], opp[0].name) && same(names[1], opp[1].name)
    const swappedName = same(names[0], opp[1].name) && same(names[1], opp[0].name)
    if (!byId && !direct && !swappedName) continue
    const t = Date.parse(m.beginAt ?? '')
    const pt = Date.parse(p.begin_at ?? p.scheduled_at ?? '')
    if (!byId && t && pt && Math.abs(t - pt) > 18 * 3600_000) continue
    const swapped = ids[0] !== null ? opp[0].id !== ids[0] : swappedName
    return { p, swapped }
  }
  return null
}

function fromPs(m: Match, { p, swapped }: { p: PSMatch; swapped: boolean }): Match {
  const opp = p.opponents.map((o) => o.opponent.id)
  const sideOf = (teamId: number | null | undefined): 'a' | 'b' | undefined => {
    if (teamId == null) return undefined
    const i = opp.indexOf(teamId)
    if (i < 0) return undefined
    return (i === 0) !== swapped ? 'a' : 'b'
  }
  const games = [...(p.games ?? [])].sort((x, y) => x.position - y.position)
  const maps: LiveMap[] = games.map((g) => {
    const finished = g.finished || g.status === 'finished'
    // série encerrada: mapa que não chegou a ser jogado não existe para a pontuação
    const status: LiveMap['status'] = finished ? 'finished' : g.status === 'running' ? 'live' : p.status === 'finished' || p.status === 'canceled' ? 'skipped' : 'upcoming'
    // a PandaScore gratuita não informa rounds: placar de rounds fica pendente (partial)
    return { name: g.map?.name || `Mapa ${g.position}`, a: 0, b: 0, halves: [], status, winner: finished ? sideOf(g.winner?.id) : undefined, partial: true }
  })
  const score = (side: 'a' | 'b') => p.results.find((r) => sideOf(r.team_id) === side)?.score ?? 0
  const status: Match['status'] =
    p.status === 'finished'
      ? 'finished'
      : p.status === 'running'
        ? 'live'
        : p.status === 'canceled' || p.status === 'postponed'
          ? 'void'
          : 'upcoming'
  const current = maps.find((x) => x.status === 'live') ?? [...maps].reverse().find((x) => x.status === 'finished')
  return {
    ...m,
    status,
    maps,
    mapsA: score('a'),
    mapsB: score('b'),
    map: current?.name ?? m.map,
    scoreA: 0,
    scoreB: 0,
    round: 0,
    done: status === 'finished' || status === 'void',
    url: null,
    syncedAt: Date.now(),
    sources: ['PandaScore'],
    conflict: null,
  }
}

async function psState(matches: Match[]): Promise<PSMatch[]> {
  if (!hasPandaScore()) return []
  // estado atual de cada partida da rodada, pelo id, numa requisição só (inclui as já encerradas)
  const ids = [...new Set(matches.map((m) => m.meta?.extId).filter((x): x is number => typeof x === 'number'))]
  const byId = ids.length ? await ps<PSMatch[]>('/csgo/matches', { 'filter[id]': ids.join(','), per_page: 100 }, 25) : []
  // partidas sem id externo: procura pelos times entre as que estão em andamento
  if (matches.every((m) => typeof m.meta?.extId === 'number')) return byId
  const running = await ps<PSMatch[]>('/csgo/matches/running', { per_page: 100 }, 25)
  return [...byId, ...running.filter((r) => !ids.includes(r.id))]
}

/** atualiza as partidas com o estado real. Partidas encerradas não são consultadas de novo. */
export async function refreshMatches(matches: Match[], teamName: (id: string) => string): Promise<Match[]> {
  const pending = matches.filter((m) => !m.done)
  if (!pending.length) return matches
  let list: PSMatch[] = []
  try {
    list = await psState(pending)
  } catch (e) {
    console.warn('[live] PandaScore indisponível nesta leitura — placar mantido do último dado:', (e as Error).message)
  }
  return matches.map((m) => {
    if (m.done) return m
    const hit = psFor(m, [teamName(m.a), teamName(m.b)], list)
    let next = hit ? fromPs(m, hit) : m
    const begin = Date.parse(next.beginAt ?? '')
    // anula só se a fonte nunca informou nada sobre a partida (sem leitura nenhuma)
    if (!next.done && !next.syncedAt && begin && Date.now() - begin > VOID_AFTER_MS) {
      next = { ...next, status: 'void', done: true }
    }
    return next
  })
}

/** lances reais: início, mapas e séries encerrados entre duas leituras */
export function diffFeed(prev: Match[], next: Match[], teamName: (id: string) => string, seq: () => number): FeedItem[] {
  const feed: FeedItem[] = []
  const byId = new Map(prev.map((m) => [m.id, m]))
  for (const m of next) {
    const p = byId.get(m.id)
    if (!p) continue
    const A = teamName(m.a)
    const B = teamName(m.b)
    const push = (text: string) => feed.push({ id: seq(), matchId: m.id, text })
    if (p.status === 'upcoming' && m.status === 'live') push(`Começou: ${A} x ${B}`)
    m.maps.forEach((mp, i) => {
      const old = p.maps[i]
      if (mp.status === 'live' && (!old || old.status === 'upcoming')) push(`${mp.name} começou · ${A} x ${B}`)
      if (mp.status === 'finished' && old?.status !== 'finished' && mp.winner) push(`${mp.winner === 'a' ? A : B} venceu o ${mp.name} contra ${mp.winner === 'a' ? B : A}`)
    })
    if (m.status === 'finished' && p.status !== 'finished') {
      const [w, ws, ls] = m.mapsA > m.mapsB ? [A, m.mapsA, m.mapsB] : [B, m.mapsB, m.mapsA]
      push(`${w} vence a série ${ws}–${ls}`)
    }
    if (m.status === 'void' && p.status !== 'void') push(`${A} x ${B} sem resultado (adiada ou cancelada) — não pontua`)
  }
  return feed
}
