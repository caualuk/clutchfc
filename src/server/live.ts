import 'server-only'
import type { FeedItem, LiveMap, Match } from '@/data/types'
import { sameTeam } from './catalog'
import { hasPandaScore, ps, type PSGame, type PSMatch } from './pandascore'
import { matchBody } from './draft5'

/**
 * Estado real das partidas da rodada, cruzando duas fontes:
 *  - PandaScore (API grátis, direto): status da série, placar de mapas e vencedor de cada mapa;
 *  - DRAFT5 (coleta autorizada): o corpo da mesma partida nos planos pagos da PandaScore,
 *    com placar de rounds de cada mapa e o round a round (dá os halves exatos).
 * A leitura mais avançada vence; se as duas estão no mesmo ponto e discordam do placar,
 * vale a API direta e a divergência fica registrada. Nada é estimado: o que nenhuma fonte
 * informa fica sem valor.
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

/** half de um round: 12 + 12 no regulamentar, depois halves de 3 na prorrogação (MR3) */
const halfOf = (round: number) => (round <= 24 ? Math.floor((round - 1) / 12) : 2 + Math.floor((round - 25) / 3))

/** quanto a partida já andou numa leitura (para escolher a fonte mais atual) */
const progress = (p: PSMatch) =>
  (p.status === 'finished' ? 1000 : p.status === 'running' ? 100 : 0) +
  p.results.reduce((s, r) => s + r.score, 0) * 10 +
  (p.games ?? []).reduce((s, g) => s + (g.rounds_score ?? []).reduce((x, r) => x + r.score, 0), 0) / 100

function fromPs(m: Match, { p, swapped }: { p: PSMatch; swapped: boolean }, sources: string[] = ['PandaScore'], conflict: string | null = null): Match {
  const opp = p.opponents.map((o) => o.opponent.id)
  const sideOf = (teamId: number | null | undefined): 'a' | 'b' | undefined => {
    if (teamId == null) return undefined
    const i = opp.indexOf(teamId)
    if (i < 0) return undefined
    return (i === 0) !== swapped ? 'a' : 'b'
  }
  const games = [...(p.games ?? [])].sort((x, y) => x.position - y.position)
  const maps: LiveMap[] = games.map((g: PSGame) => {
    const finished = g.finished || g.status === 'finished'
    // série encerrada: mapa que não chegou a ser jogado não existe para a pontuação
    const status: LiveMap['status'] = finished ? 'finished' : g.status === 'running' ? 'live' : p.status === 'finished' || p.status === 'canceled' ? 'skipped' : 'upcoming'
    const base = { name: g.map?.name || `Mapa ${g.position}`, status, winner: finished ? sideOf(g.winner?.id) : undefined }
    // placar de rounds (DRAFT5): por time, convertido para os lados a/b da rodada
    const rs = g.rounds_score ?? []
    if (!rs.length) return { ...base, a: 0, b: 0, halves: [], partial: true }
    const a = rs.filter((r) => sideOf(r.team_id) === 'a').reduce((x, r) => x + r.score, 0)
    const b = rs.filter((r) => sideOf(r.team_id) === 'b').reduce((x, r) => x + r.score, 0)
    // halves exatos a partir do round a round; sem ele, o placar vale mas os halves ficam pendentes
    const rounds = g.rounds ?? []
    const halves: [number, number][] = []
    for (const r of rounds) {
      const h = halfOf(r.round)
      while (halves.length <= h) halves.push([0, 0])
      const side = sideOf(r.winner_team)
      if (side) halves[h][side === 'a' ? 0 : 1]++
    }
    const complete = rounds.length === a + b
    return { ...base, a, b, halves: complete ? halves : [], partial: !complete }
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
    scoreA: current?.a ?? 0,
    scoreB: current?.b ?? 0,
    round: current ? current.a + current.b : 0,
    done: status === 'finished' || status === 'void',
    url: null,
    syncedAt: Date.now(),
    sources,
    conflict,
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
  // corpo da partida via DRAFT5 (rounds) para as que já começaram ou estão perto de começar
  const bodies = new Map<number, PSMatch>()
  await Promise.all(
    pending.map(async (m) => {
      const id = m.meta?.extId
      const begin = Date.parse(m.beginAt ?? '')
      if (typeof id !== 'number' || (begin && begin - Date.now() > 15 * 60_000)) return
      const got = await matchBody(id).catch(() => null)
      if (got?.body) bodies.set(id, got.body)
    }),
  )
  return matches.map((m) => {
    if (m.done) return m
    const names: [string, string] = [teamName(m.a), teamName(m.b)]
    const hit = psFor(m, names, list)
    const body = typeof m.meta?.extId === 'number' ? bodies.get(m.meta.extId) : undefined
    // lados recalculados para o corpo do DRAFT5 (a ordem dos times pode ser outra)
    const bodyHit = body ? psFor(m, names, [body]) : null
    let next = m
    if (hit && bodyHit) {
      const body = bodyHit.p
      const pf = progress(hit.p)
      const pb = progress(body)
      const sameSeries = JSON.stringify([...hit.p.results].sort((x, y) => x.team_id - y.team_id)) === JSON.stringify([...body.results].sort((x, y) => x.team_id - y.team_id))
      if (Math.floor(pb / 10) === Math.floor(pf / 10) && !sameSeries) {
        // mesmo ponto da partida, placares diferentes: vale a API direta, divergência registrada
        next = fromPs(m, hit, ['PandaScore'], 'DRAFT5 diverge da PandaScore no placar da série')
      } else if (pb >= pf) next = fromPs(m, bodyHit, ['PandaScore', 'DRAFT5'])
      else next = fromPs(m, hit, ['PandaScore'])
    } else if (hit) next = fromPs(m, hit)
    else if (bodyHit) next = fromPs(m, bodyHit, ['DRAFT5'])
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
