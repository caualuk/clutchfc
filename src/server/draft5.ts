import 'server-only'
import { PLAYERS } from '@/data/game'
import type { RealGame, RealMatchStats, RealPlayerLine } from '@/data/types'
import { db } from './db'

/**
 * Stats reais por jogador (K/A/D, ADR, KAST, rating) lidas do DRAFT5 — coleta autorizada
 * pelo DRAFT5 por e-mail. As páginas trazem os dados no formato da PandaScore, com os
 * mesmos ids de partida/jogador/time do resto do app, então o cruzamento é exato.
 *
 * Coleta educada: requisições em fila (uma por vez, com intervalo mínimo), User-Agent
 * identificado, partida encerrada é buscada uma única vez e fica no banco para sempre.
 * DRAFT5_SCRAPER=off no .env.local desliga tudo.
 */

const BASE = 'https://draft5.gg'
const UA = 'ClutchFC/1.0 (fantasy de CS2; coleta autorizada pelo DRAFT5)'
/** intervalo mínimo entre duas requisições ao DRAFT5 */
const GAP_MS = 2500
/** partida em andamento: no máximo uma leitura a cada */
const LIVE_REFRESH_MS = 90_000
/** índice partida PandaScore → partida DRAFT5 */
const INDEX_TTL_MS = 3 * 60_000
const INDEX_RETRY_MS = 60_000

export const draft5Enabled = () => process.env.DRAFT5_SCRAPER !== 'off'

// ---------------------------------------------------------------- HTTP em fila
let lastAt = 0
let queue: Promise<unknown> = Promise.resolve()

function get(path: string): Promise<string> {
  const run = queue.then(async () => {
    const wait = lastAt + GAP_MS - Date.now()
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    lastAt = Date.now()
    const res = await fetch(BASE + path, {
      headers: { 'User-Agent': UA, Accept: 'text/html' },
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    })
    if (!res.ok) throw new Error(`DRAFT5 ${res.status} em ${path}`)
    return res.text()
  })
  queue = run.catch(() => {})
  return run
}

// ---------------------------------------------------------------- parsing
/** junta os pedaços do payload do Next.js (self.__next_f.push) em um texto só */
export function flight(html: string) {
  let out = ''
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)) {
    try {
      out += JSON.parse(`"${m[1]}"`)
    } catch {
      /* pedaço malformado: ignora */
    }
  }
  return out
}

/** fim do objeto JSON que começa em `start` (respeita strings) */
function objectEnd(s: string, start: number) {
  let depth = 0
  let inStr = false
  for (let i = start; i < s.length; i++) {
    const c = s[i]
    if (inStr) {
      if (c === '\\') i++
      else if (c === '"') inStr = false
    } else if (c === '"') inStr = true
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) return i + 1
  }
  return -1
}

/** objeto JSON que contém a posição `pos` */
function objectAround(s: string, pos: number): Record<string, unknown> | null {
  let depth = 0
  for (let i = pos; i >= 0; i--) {
    const c = s[i]
    if (c === '}') depth++
    else if (c === '{') {
      if (depth === 0) {
        const end = objectEnd(s, i)
        if (end < 0) return null
        try {
          return JSON.parse(s.slice(i, end))
        } catch {
          return null
        }
      }
      depth--
    }
  }
  return null
}

interface PSStat {
  kills: number
  assists: number
  deaths: number
  headshots: number
  adr: number
  kast: number
  rating: number
  first_kills_diff: number
  flash_assists: number
  player: { id: number; name: string; image_url?: string | null }
  team: { id: number }
}
interface PSGameFull {
  id: number
  position: number
  status: RealGame['status']
  map?: { name: string } | null
  winner?: { id: number | null } | null
  match?: { status?: string } | null
  teams?: { id: number; name: string; acronym: string | null; image_url: string | null }[]
  players?: PSStat[]
  rounds_score?: { team_id: number; score: number }[]
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

export function parseMatch(html: string, psId: number, d5Id: number): RealMatchStats {
  const f = flight(html)
  const games = new Map<number, PSGameFull>()
  for (const m of f.matchAll(/"rounds_score":/g)) {
    const o = objectAround(f, m.index!) as PSGameFull | null
    if (!o || typeof o.id !== 'number' || games.has(o.id)) continue
    if ((o as unknown as { match_id?: number }).match_id !== psId) continue
    games.set(o.id, o)
  }
  const byExt = new Map(PLAYERS.filter((p) => p.extId != null).map((p) => [p.extId!, p]))
  const list = [...games.values()].sort((a, b) => a.position - b.position)
  const teams = list.find((g) => g.teams?.length)?.teams ?? []
  const out: RealGame[] = list.map((g) => ({
    id: g.id,
    position: g.position,
    map: g.map?.name ?? `Mapa ${g.position}`,
    status: g.status,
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
  const matchDone = list.some((g) => g.match?.status === 'finished')
  const final = matchDone && out.length > 0 && out.filter((g) => g.status === 'finished').every((g) => g.players.length >= 10)
  return {
    matchId: psId,
    source: 'draft5',
    url: `${BASE}/partida/${d5Id}`,
    fetchedAt: Date.now(),
    final,
    teams: teams.map((t) => ({ extId: t.id, name: t.name, acronym: t.acronym, logo: t.image_url })),
    games: out,
  }
}

// ---------------------------------------------------------------- índice PandaScore → DRAFT5
let index = new Map<number, number>()
let indexAt = 0
let indexing: Promise<void> | null = null

/** listagens do DRAFT5 trazem, por partida, o matchId deles e o pandaScoreId */
function indexFrom(html: string, into: Map<number, number>) {
  const f = flight(html)
  const starts = [...f.matchAll(/"matchId":(\d+),"matchDate"/g)].map((m) => ({ at: m.index!, id: Number(m[1]) }))
  for (const m of f.matchAll(/"pandaScoreId":"?(\d+)"?/g)) {
    // o matchId do objeto é o último "matchId…matchDate" antes do pandaScoreId
    let owner: number | null = null
    for (const s of starts) {
      if (s.at > m.index!) break
      owner = s.id
    }
    if (owner) into.set(Number(m[1]), owner)
  }
}

async function refreshIndex() {
  if (indexing) return indexing
  indexing = (async () => {
    const next = new Map(index)
    // início: ao vivo e próximas · resultados: encerradas
    for (const path of ['/', '/resultados']) {
      try {
        indexFrom(await get(path), next)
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

// ---------------------------------------------------------------- cache no banco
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

const inflight = new Map<number, Promise<RealMatchStats | null>>()

/** stats reais da partida (id da PandaScore); null quando o DRAFT5 não cobre a partida */
export async function realStats(psId: number): Promise<RealMatchStats | null> {
  const row = load(psId)
  const cached = row ? (JSON.parse(row.data) as RealMatchStats) : null
  if (cached?.final) return cached
  if (!draft5Enabled()) return cached
  if (row && Date.now() - row.fetched_at < LIVE_REFRESH_MS) return cached

  const running = inflight.get(psId)
  if (running) return running
  const job = (async () => {
    try {
      const d5 = await draft5Id(psId)
      if (!d5) return cached
      const stats = parseMatch(await get(`/partida/${d5}`), psId, d5)
      save(stats)
      return stats
    } catch (e) {
      console.warn('[draft5]', (e as Error).message)
      return cached
    }
  })().finally(() => inflight.delete(psId))
  inflight.set(psId, job)
  return job
}
