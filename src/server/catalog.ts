import 'server-only'
import { demoCatalog, hash01, ratePlayer, TEAM_PALETTE, type Catalog, type Player, type Role, type Team } from '@/data/game'
import type { MatchMeta } from '@/data/types'
import { kvGet, kvSet } from './db'
import { hasPandaScore, ps, recentRange, type PSMatch, type PSTeam, type PSTournament } from './pandascore'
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
export const CATALOG_SCHEMA = 6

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
  // sem fonte real não há partidas reais: a rodada fica aguardando (nada de confronto inventado)
  void ids
  return { ...c, schema: CATALOG_SCHEMA, pairs: [] }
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

/** nome normalizado para comparar times entre fontes ("Team Vitality" ~ "Vitality") */
export const norm = (s: string | null | undefined) =>
  (s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(team|esports?|gaming|club|e-?sports)\b/g, '')
    .replace(/[^a-z0-9]/g, '')

/** dois nomes de time são o mesmo time? (aceita nome, sigla ou abreviação) */
export function sameTeam(lpTeam: string | null, name: string, acronym?: string | null): boolean {
  const a = norm(lpTeam)
  if (!a) return false
  const names = [norm(name), norm(acronym)].filter(Boolean)
  return names.some((b) => a === b || (a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a))))
}

interface Candidate {
  key: string
  nick: string
  /** função confirmada por uma fonte */
  role?: Role
  /** "igl=y" no elenco ou função "igl" */
  igl?: boolean
}

/** escolhe 5 titulares e distribui as funções: confirmadas primeiro, o resto pela ordem padrão */
function lineupWithRoles<T extends Candidate>(players: T[]): { p: T; role: Role; estimated: boolean }[] {
  const known = (p: T) => p.role ?? (p.igl ? 'IGL' : undefined) ?? knownRole(p.nick)
  // jogadores com função conhecida/famosos têm prioridade na escalação titular
  const fame = (p: T) => (known(p) ? 1 : 0) + starBoost(p.nick)
  // estrelas escolhem a função primeiro (ex.: donk fica com ENTRY mesmo com outro entry no elenco)
  const starters = [...players].sort((a, b) => fame(b) - fame(a)).slice(0, 5)
  const free = new Set<Role>(ROLE_ORDER)
  const out: { p: T; role: Role; estimated: boolean }[] = []
  const rest: T[] = []
  // o IGL confirmado escolhe primeiro: no CS ele também pode ser AWP/rifler, mas aqui a função dele é IGL
  for (const p of [...starters].sort((a, b) => Number(known(b) === 'IGL') - Number(known(a) === 'IGL'))) {
    const r = known(p)
    if (r && r !== 'COACH' && free.has(r)) {
      free.delete(r)
      out.push({ p, role: r, estimated: !p.role && !p.igl })
    } else rest.push(p)
  }
  for (const p of rest) {
    const r = ROLE_ORDER.find((x) => free.has(x))!
    free.delete(r)
    out.push({ p, role: r, estimated: true })
  }
  return out
}

/** janela da rodada: jogos reais que começam até 24 h depois do primeiro */
const ROUND_WINDOW_MS = 24 * 3600_000
/** o jogo precisa começar pelo menos este tempo depois de montar a rodada (para dar tempo de escalar) */
const MIN_LEAD_MS = 10 * 60_000
const MAX_MATCHES = 12

/**
 * Seleciona os confrontos reais da rodada: só jogos que ainda não começaram,
 * entre times do catálogo, sem repetir time, dentro da janela do primeiro jogo.
 */
function realRound(cands: { a: string; b: string; begin: number; priority: number; meta: MatchMeta }[], valid: Set<string>): Pairing[] {
  const now = Date.now()
  const ok = cands
    .filter((c) => valid.has(c.a) && valid.has(c.b) && c.a !== c.b && Number.isFinite(c.begin) && c.begin >= now + MIN_LEAD_MS)
    .sort((x, y) => x.begin - y.begin)
  if (!ok.length) return []
  const first = ok[0].begin
  const inWindow = ok.filter((c) => c.begin <= first + ROUND_WINDOW_MS).sort((x, y) => y.priority - x.priority || x.begin - y.begin)
  const used = new Set<string>()
  const pairs: Pairing[] = []
  for (const c of inWindow) {
    if (used.has(c.a) || used.has(c.b) || pairs.length >= MAX_MATCHES) continue
    used.add(c.a)
    used.add(c.b)
    pairs.push({ a: c.a, b: c.b, meta: c.meta })
  }
  return pairs.sort((x, y) => Date.parse(x.meta?.beginAt ?? '') - Date.parse(y.meta?.beginAt ?? ''))
}

async function fromPandaScore(): Promise<CatalogWithPairs | null> {
  const since = Date.now() - ACTIVE_DAYS * 864e5
  const [running, upcoming, past, tRunning, tUpcoming, tPast] = await Promise.all([
    ps<PSMatch[]>('/csgo/matches/running', { per_page: 50 }, 60),
    ps<PSMatch[]>('/csgo/matches/upcoming', { per_page: 100, sort: 'begin_at' }, 300),
    // com range: sem ele a PandaScore devolve primeiro as partidas sem begin_at (antigas)
    pages<PSMatch>('/csgo/matches/past', { sort: '-begin_at', 'filter[forfeit]': 'false', 'range[begin_at]': recentRange(ACTIVE_DAYS) }, 3, 1800),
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
    const cands = (t.players ?? [])
      .filter((p) => p.active !== false && !seenPlayers.has(p.id))
      // a PandaScore não informa a função no CS: função conhecida (roles.ts) ou estimada
      .map((p) => ({ key: String(p.id), nick: p.name, ps: p }))
    const lineup = lineupWithRoles(cands)
    if (lineup.length < 5) continue
    const st = strength(t.id)
    const [color, color2] = TEAM_PALETTE[Math.floor(hash01(t.name) * TEAM_PALETTE.length)]
    const tid = teamId(t.id)
    teams.push({ id: tid, name: t.name, tag: (t.acronym || t.name.slice(0, 4)).toUpperCase(), color, color2, rank: 0, logo: t.image_url, location: t.location })
    for (const { p: c, role, estimated } of lineup) {
      const p = c.ps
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
        // foto da PandaScore; sem ela o jogador fica sem foto
        photo: p.image_url ?? null,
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

  // ---- rodada: só partidas reais marcadas (quem não tem jogo não pontua, como no Cartola)
  const tierW: Record<string, number> = { s: 3, a: 2, b: 1 }
  const pairs = realRound(
    upcoming
      .filter((m) => m.opponents.length === 2 && m.opponents.every((o) => o.type === 'Team'))
      .map((m) => ({
        a: teamId(m.opponents[0].opponent.id),
        b: teamId(m.opponents[1].opponent.id),
        begin: Date.parse(m.begin_at ?? m.scheduled_at ?? ''),
        priority: tierW[m.tournament?.tier ?? ''] ?? 0,
        meta: {
          extId: m.id,
          name: m.name,
          tournament: m.tournament?.name,
          league: m.league?.name,
          leagueLogo: m.league?.image_url ?? null,
          beginAt: m.begin_at ?? m.scheduled_at,
          bestOf: m.number_of_games,
        },
      })),
    valid,
  )

  return { source: 'pandascore', schema: CATALOG_SCHEMA, fetchedAt: Date.now(), teams, players, pairs }
}

/** Monta um catálogo novo: PandaScore; sem token ou com falha, catálogo de demonstração (sem partidas). */
export async function buildCatalog(): Promise<CatalogWithPairs> {
  if (hasPandaScore()) {
    try {
      const c = await fromPandaScore()
      if (c) return c
      console.warn('[catalog] PandaScore sem elencos completos agora')
    } catch (e) {
      console.warn('[catalog] falha ao consultar PandaScore:', (e as Error).message)
    }
  }
  console.warn('[catalog] usando dados de demonstração')
  return demoWithPairs()
}

export function loadStoredCatalog(): CatalogWithPairs | null {
  return kvGet<CatalogWithPairs>('catalog')
}

export function storeCatalog(c: CatalogWithPairs) {
  kvSet('catalog', c)
}
