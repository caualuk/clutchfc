import 'server-only'
import { demoCatalog, hash01, ratePlayer, TEAM_PALETTE, type Catalog, type Player, type Role, type Team } from '@/data/game'
import type { MatchMeta } from '@/data/types'
import { kvGet, kvSet } from './db'
import { hasPandaScore, ps, type PSMatch, type PSPlayer, type PSTeam, type PSTournament } from './pandascore'
import { knownRole, starBoost } from './roles'

/** confrontos que viram as partidas da rodada */
export interface Pairing {
  a: string
  b: string
  meta?: MatchMeta
}

export interface CatalogWithPairs extends Catalog {
  pairs: Pairing[]
}

/** muda quando a montagem do catálogo muda — força uma reconstrução no próximo boot */
export const CATALOG_SCHEMA = 3

/** janela usada para decidir quem está "na ativa" */
const ACTIVE_DAYS = 150
const TIERS = 's,a,b'
const TIER_WEIGHT: Record<string, number> = { s: 1, a: 0.8, b: 0.62, c: 0.48, d: 0.35 }
/** ordem de preenchimento das funções que não conhecemos */
const ROLE_ORDER: Role[] = ['AWP', 'ENTRY', 'IGL', 'LURKER', 'SUPORTE']

const teamId = (id: number) => `ps-${id}`

function demoWithPairs(): CatalogWithPairs {
  const c = demoCatalog()
  const ids = c.teams.map((t) => t.id)
  const pairs: Pairing[] = []
  for (let i = 0; i < ids.length; i += 2) pairs.push({ a: ids[i], b: ids[i + 1], meta: { tournament: 'Major Season (demo)', league: 'Clutch League', bestOf: 1 } })
  return { ...c, schema: CATALOG_SCHEMA, pairs }
}

/** busca todas as páginas de um endpoint de lista (limitado para respeitar a cota da API) */
async function pages<T>(path: string, params: Record<string, string | number>, maxPages: number, ttl: number): Promise<T[]> {
  const out: T[] = []
  for (let page = 1; page <= maxPages; page++) {
    const chunk = await ps<T[]>(path, { ...params, per_page: 100, page }, ttl)
    out.push(...chunk)
    if (chunk.length < 100) break
  }
  return out
}

/** escolhe 5 titulares e distribui as funções: conhecidas primeiro, o resto pela ordem padrão */
function lineupWithRoles(players: PSPlayer[]): { p: PSPlayer; role: Role; estimated: boolean }[] {
  const active = players.filter((p) => p.active !== false)
  // jogadores famosos têm prioridade na escalação titular
  const fame = (p: PSPlayer) => (knownRole(p.name) ? 1 : 0) + starBoost(p.name)
  // estrelas escolhem a função primeiro (ex.: donk fica com ENTRY mesmo com outro entry no elenco)
  const starters = [...active].sort((a, b) => fame(b) - fame(a)).slice(0, 5)
  const free = new Set<Role>(ROLE_ORDER)
  const out: { p: PSPlayer; role: Role; estimated: boolean }[] = []
  const rest: PSPlayer[] = []
  for (const p of starters) {
    const r = knownRole(p.name)
    if (r && free.has(r)) {
      free.delete(r)
      out.push({ p, role: r, estimated: false })
    } else rest.push(p)
  }
  for (const p of rest) {
    const r = ROLE_ORDER.find((x) => free.has(x))!
    free.delete(r)
    out.push({ p, role: r, estimated: true })
  }
  return out
}

async function fromPandaScore(): Promise<CatalogWithPairs | null> {
  const since = Date.now() - ACTIVE_DAYS * 864e5
  const [running, upcoming, past, tRunning, tUpcoming, tPast] = await Promise.all([
    ps<PSMatch[]>('/csgo/matches/running', { per_page: 50 }, 60),
    ps<PSMatch[]>('/csgo/matches/upcoming', { per_page: 100, sort: 'begin_at' }, 300),
    pages<PSMatch>('/csgo/matches/past', { sort: '-begin_at' }, 3, 1800),
    ps<PSTournament[]>('/csgo/tournaments/running', { per_page: 100, 'filter[tier]': TIERS }, 900),
    ps<PSTournament[]>('/csgo/tournaments/upcoming', { per_page: 100, 'filter[tier]': TIERS }, 1800),
    pages<PSTournament>('/csgo/tournaments/past', { sort: '-begin_at', 'filter[tier]': TIERS }, 2, 3600),
  ])

  // ---- quem está na ativa: times de campeonatos tier S/A/B recentes, em andamento ou futuros.
  // A força soma o peso de cada campeonato disputado (quem joga muitos tier S é elite)…
  const score = new Map<number, number>()
  const add = (id: number, v: number) => score.set(id, (score.get(id) ?? 0) + v)
  for (const t of [...tRunning, ...tUpcoming, ...tPast]) {
    if (t.end_at && Date.parse(t.end_at) < since) continue
    const w = TIER_WEIGHT[t.tier ?? ''] ?? 0.3
    for (const team of t.teams ?? []) add(team.id, w * w)
  }
  for (const m of [...running, ...upcoming]) {
    if (!['s', 'a', 'b'].includes(m.tournament?.tier ?? '')) continue
    for (const o of m.opponents) if (o.type === 'Team') add(o.opponent.id, 0)
  }
  const ids = [...score.keys()]
  // …mais as vitórias recentes, ponderadas pelo nível do campeonato
  for (const m of past) {
    if (!m.winner_id || !score.has(m.winner_id) || (m.begin_at && Date.parse(m.begin_at) < since)) continue
    add(m.winner_id, (TIER_WEIGHT[m.tournament?.tier ?? ''] ?? 0.3) ** 2 * 0.5)
  }
  // posição relativa (0 = mais fraco, 1 = mais forte)
  const ordered = [...ids].sort((a, b) => (score.get(a) ?? 0) - (score.get(b) ?? 0))
  const pct = new Map(ordered.map((id, i) => [id, ordered.length > 1 ? i / (ordered.length - 1) : 0.5]))
  const strength = (id: number) => pct.get(id) ?? 0.3

  // ---- elencos atuais (com fotos)
  if (ids.length < 4) return null
  const rosters: PSTeam[] = []
  for (let i = 0; i < ids.length; i += 100) {
    rosters.push(...(await ps<PSTeam[]>('/csgo/teams', { 'filter[id]': ids.slice(i, i + 100).join(','), per_page: 100 }, 3600)))
  }

  const teams: Team[] = []
  const players: Player[] = []
  const seenPlayers = new Set<number>()
  for (const t of rosters) {
    const lineup = lineupWithRoles((t.players ?? []).filter((p) => !seenPlayers.has(p.id)))
    if (lineup.length < 5) continue
    const st = strength(t.id)
    const [color, color2] = TEAM_PALETTE[Math.floor(hash01(t.name) * TEAM_PALETTE.length)]
    const tid = teamId(t.id)
    teams.push({ id: tid, name: t.name, tag: (t.acronym || t.name.slice(0, 4)).toUpperCase(), color, color2, rank: 0, logo: t.image_url, location: t.location })
    for (const { p, role, estimated } of lineup) {
      seenPlayers.add(p.id)
      players.push({
        id: `ps-p${p.id}`,
        extId: p.id,
        nick: p.name,
        name: [p.first_name, p.last_name].filter(Boolean).join(' ') || p.name,
        teamId: tid,
        role,
        roleEstimated: estimated,
        country: p.nationality ?? '',
        photo: p.image_url,
        ...ratePlayer(role, Math.min(1.25, st + starBoost(p.name)), p.name),
      })
    }
    // a API não lista técnicos: o "coach" representa a comissão técnica do time
    players.push({
      id: `${tid}-coach`,
      nick: `${(t.acronym || t.name).toUpperCase()} Staff`,
      name: `Comissão técnica · ${t.name}`,
      teamId: tid,
      role: 'COACH',
      country: t.location ?? '',
      photo: t.image_url,
      ...ratePlayer('COACH', st, t.name),
    })
  }
  if (teams.length < 4) return null

  const str = (t: Team) => strength(Number(t.id.slice(3)))
  teams.sort((x, y) => str(y) - str(x))
  teams.forEach((t, i) => (t.rank = i + 1))
  const valid = new Set(teams.map((t) => t.id))

  // ---- rodada no estilo Cartola: todo time joga.
  // 1) confrontos reais (ao vivo e próximos) entre times do catálogo
  const pairs: Pairing[] = []
  const used = new Set<string>()
  for (const m of [...running, ...upcoming]) {
    if (m.opponents.length !== 2 || !m.opponents.every((o) => o.type === 'Team')) continue
    const [a, b] = m.opponents.map((o) => teamId(o.opponent.id))
    if (!valid.has(a) || !valid.has(b) || used.has(a) || used.has(b)) continue
    used.add(a)
    used.add(b)
    pairs.push({
      a,
      b,
      meta: {
        extId: m.id,
        name: m.name,
        tournament: m.tournament?.name,
        league: m.league?.name,
        leagueLogo: m.league?.image_url ?? null,
        beginAt: m.begin_at ?? m.scheduled_at,
        bestOf: m.number_of_games,
      },
    })
  }
  // 2) quem não tem jogo marcado enfrenta um adversário de nível parecido (confronto simulado)
  const left = teams.filter((t) => !used.has(t.id))
  for (let i = 0; i + 1 < left.length; i += 2) pairs.push({ a: left[i].id, b: left[i + 1].id, meta: { tournament: 'Confronto Clutch FC', league: 'Simulado', bestOf: 1 } })
  // número ímpar: o último time fica de fora da rodada (como uma folga)

  return { source: 'pandascore', schema: CATALOG_SCHEMA, fetchedAt: Date.now(), teams, players, pairs }
}

/** Monta um catálogo novo (PandaScore quando possível, senão demonstração). */
export async function buildCatalog(): Promise<CatalogWithPairs> {
  if (hasPandaScore()) {
    try {
      const c = await fromPandaScore()
      if (c) return c
      console.warn('[catalog] PandaScore sem elencos completos agora — usando dados de demonstração')
    } catch (e) {
      console.warn('[catalog] falha ao consultar PandaScore:', (e as Error).message)
    }
  }
  return demoWithPairs()
}

export function loadStoredCatalog(): CatalogWithPairs | null {
  return kvGet<CatalogWithPairs>('catalog')
}

export function storeCatalog(c: CatalogWithPairs) {
  kvSet('catalog', c)
}
