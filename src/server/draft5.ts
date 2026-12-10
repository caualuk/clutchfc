import 'server-only'
import { PLAYERS } from '@/data/game'
import type { RealGame, RealMatchStats, RealPlayerLine } from '@/data/types'
import { db } from './db'
import type { PSMatch } from './pandascore'

/**
 * DRAFT5 (coleta autorizada pelo DRAFT5 por e-mail) — usado para o que o plano grátis da
 * PandaScore não entrega:
 *  - placar de rounds de cada mapa (ao vivo e encerrado) e o round a round;
 *  - stats reais por jogador e por mapa (K/A/D, HS, ADR, KAST, rating, entry, flash assists).
 *
 * A API do DRAFT5 devolve, por partida, o corpo da partida da PandaScore (planos pagos que
 * o DRAFT5 assina) — mesmos ids de partida, jogadores e times do resto do app. Usamos esse
 * corpo estruturado como verdade; campos digitados à mão pela redação do DRAFT5 (placar da
 * série, placar por mapa) não são usados, pois podem divergir (ex.: magic x INFINITE, 2-1 x 2-0).
 *
 * Coleta educada: fila com uma requisição por vez e intervalo mínimo, User-Agent identificado,
 * partida encerrada lida uma única vez e guardada no banco. DRAFT5_SCRAPER=off desliga.
 */

const API = 'https://api.draft5.gg'
const SITE = 'https://draft5.gg'
const UA = 'ClutchFC/1.0 (fantasy de CS2; coleta autorizada pelo DRAFT5)'
/** intervalo mínimo entre duas requisições ao DRAFT5 */
const GAP_MS = 1500
/** partida em andamento: no máximo uma leitura a cada */
export const LIVE_REFRESH_MS = 45_000
/** índice partida PandaScore → partida DRAFT5 */
const INDEX_TTL_MS = 2 * 60_000
const INDEX_RETRY_MS = 45_000

export const draft5Enabled = () => process.env.DRAFT5_SCRAPER !== 'off'

// ---------------------------------------------------------------- HTTP em fila
let lastAt = 0
let queue: Promise<unknown> = Promise.resolve()

function api<T>(path: string): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastAt + GAP_MS - Date.now()
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    lastAt = Date.now()
    const res = await fetch(API + path, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    })
    if (!res.ok) throw new Error(`DRAFT5 ${res.status} em ${path}`)
    const body = (await res.json()) as { status: string; data: T; error: unknown }
    if (body.status !== 'success') throw new Error(`DRAFT5 erro em ${path}`)
    return body.data
  })
  queue = run.catch(() => {})
  return run
}

// ---------------------------------------------------------------- índice PandaScore → DRAFT5
interface D5ListItem {
  matchId: number
  pandaScoreId: string | null
}
let index = new Map<number, number>()
let indexAt = 0
let indexing: Promise<void> | null = null

async function refreshIndex() {
  if (indexing) return indexing
  indexing = (async () => {
    const next = new Map(index)
    // ao vivo + próximas, e encerradas recentes
    for (const finished of [0, 1]) {
      try {
        const d = await api<{ list: D5ListItem[] }>(`/matches?amount=60&page=1&finished=${finished}`)
        for (const m of d.list) if (m.pandaScoreId && /^\d+$/.test(m.pandaScoreId)) next.set(Number(m.pandaScoreId), m.matchId)
      } catch (e) {
        console.warn('[draft5]', (e as Error).message)
      }
    }
    index = next
    indexAt = Date.now()
  })().finally(() => {
    indexing = null
  })
  return indexing
}

async function draft5Id(psId: number) {
  if (Date.now() - indexAt > INDEX_TTL_MS) await refreshIndex()
  else if (!index.has(psId) && Date.now() - indexAt > INDEX_RETRY_MS) await refreshIndex()
  return index.get(psId) ?? null
}

// ---------------------------------------------------------------- corpo da partida (formato PandaScore)
const bodies = new Map<number, { at: number; d5: number; body: PSMatch | null }>()
const inflight = new Map<number, Promise<{ d5: number; body: PSMatch | null } | null>>()

/**
 * Corpo da partida no formato da PandaScore (com rounds e stats), via DRAFT5.
 * null quando o DRAFT5 não cobre a partida.
 */
export async function matchBody(psId: number, maxAgeMs = LIVE_REFRESH_MS) {
  if (!draft5Enabled()) return null
  const hit = bodies.get(psId)
  if (hit && Date.now() - hit.at < maxAgeMs) return hit
  const running = inflight.get(psId)
  if (running) return running
  const job = (async () => {
    try {
      const d5 = await draft5Id(psId)
      if (!d5) return null
      const d = await api<{ pandaScoreId: string | null; pandaScoreMatchBody: PSMatch | string | null }>(`/matches/${d5}`)
      const raw = d.pandaScoreMatchBody
      const body = typeof raw === 'string' ? (JSON.parse(raw) as PSMatch) : raw
      // confere que é mesmo a partida pedida
      const ok = body && body.id === psId ? body : null
      const out = { at: Date.now(), d5, body: ok }
      bodies.set(psId, out)
      return out
    } catch (e) {
      console.warn('[draft5]', (e as Error).message)
      return hit ?? null
    }
  })().finally(() => inflight.delete(psId))
  inflight.set(psId, job)
  return job
}

// ---------------------------------------------------------------- stats por jogador
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

export function statsFromBody(body: PSMatch, d5: number): RealMatchStats {
  const byExt = new Map(PLAYERS.filter((p) => p.extId != null).map((p) => [p.extId!, p]))
  const list = [...(body.games ?? [])].sort((a, b) => a.position - b.position)
  const teams = list.find((g) => g.teams?.length)?.teams ?? body.opponents.map((o) => o.opponent)
  const games: RealGame[] = list.map((g) => ({
    id: g.id,
    position: g.position,
    map: g.map?.name ?? `Mapa ${g.position}`,
    status: g.status === 'finished' || g.finished ? 'finished' : g.status === 'running' ? 'running' : 'not_started',
    score: Object.fromEntries((g.rounds_score ?? []).map((r) => [String(r.team_id), r.score])),
    winnerExtId: g.winner?.id ?? null,
    players: (g.players ?? []).map((s): RealPlayerLine => {
      const p = byExt.get(s.player.id)
      return {
        extId: s.player.id,
        playerId: p?.id ?? null,
        nick: s.player.name,
        photo: p?.photo ?? s.player.image_url ?? null,
        teamExtId: s.team.id,
        k: num(s.kills),
        a: num(s.assists),
        d: num(s.deaths),
        hs: num(s.headshots),
        adr: num(s.adr),
        kast: num(s.kast),
        rating: num(s.rating),
        fkDiff: num(s.first_kills_diff),
        flashAssists: num(s.flash_assists),
      }
    }),
  }))
  const final = body.status === 'finished' && games.filter((g) => g.status === 'finished').every((g) => g.players.length >= 10)
  return {
    matchId: body.id,
    source: 'draft5',
    url: `${SITE}/partida/${d5}`,
    fetchedAt: Date.now(),
    final,
    teams: teams.map((t) => ({ extId: t.id, name: t.name, acronym: t.acronym, logo: t.image_url })),
    games,
  }
}

interface Row {
  data: string
  final: number
  fetched_at: number
}
const load = (psId: number) => db().prepare('SELECT data, final, fetched_at FROM real_stats WHERE ps_match_id = ?').get(psId) as Row | undefined

function save(s: RealMatchStats) {
  db()
    .prepare(
      `INSERT INTO real_stats (ps_match_id, source, data, final, fetched_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(ps_match_id) DO UPDATE SET data = excluded.data, final = excluded.final, fetched_at = excluded.fetched_at`,
    )
    .run(s.matchId, s.source, JSON.stringify(s), s.final ? 1 : 0, s.fetchedAt)
}

/** stats reais da partida (id da PandaScore); null quando o DRAFT5 não cobre a partida */
export async function realStats(psId: number): Promise<RealMatchStats | null> {
  const row = load(psId)
  const cached = row ? (JSON.parse(row.data) as RealMatchStats) : null
  if (cached?.final) return cached
  if (!draft5Enabled()) return cached
  const got = await matchBody(psId)
  if (!got?.body) return cached
  const stats = statsFromBody(got.body, got.d5)
  save(stats)
  return stats
}

// ---------------------------------------------------------------- junção com a API grátis
const stage = (s: string | undefined, finished?: boolean) => (finished || s === 'finished' ? 2 : s === 'running' ? 1 : 0)

/**
 * Junta a leitura grátis da PandaScore (rápida, sem rounds) com o corpo vindo do DRAFT5
 * (com rounds, mas sincronizado a cada ~5 min): mapa a mapa vale o status/vencedor mais
 * avançado; os rounds do DRAFT5 só entram se aquele mapa está no mesmo ponto nas duas.
 */
export function mergeBody(free: PSMatch, body: PSMatch): PSMatch {
  const freeGames = free.games ?? []
  const games = freeGames.map((fg) => {
    const bg = body.games?.find((x) => x.position === fg.position)
    if (!bg) return fg
    const fs = stage(fg.status, fg.finished)
    const bs = stage(bg.status, bg.finished)
    if (bs > fs) return bg
    // a grátis está à frente (ex.: mapa acabou de começar/terminar): status dela, sem rounds velhos
    if (fs > bs) return { ...fg, map: fg.map?.name ? fg.map : bg.map }
    return { ...bg, winner: bg.winner?.id ? bg.winner : fg.winner }
  })
  for (const bg of body.games ?? []) if (!games.some((g) => g.position === bg.position)) games.push(bg)
  const freeAhead = stage(free.status) > stage(body.status) || free.results.reduce((s, r) => s + r.score, 0) > body.results.reduce((s, r) => s + r.score, 0)
  return { ...body, status: freeAhead ? free.status : body.status, results: freeAhead ? free.results : body.results, winner_id: freeAhead ? free.winner_id : body.winner_id, games }
}
