import 'server-only'

/**
 * Cliente mínimo da PandaScore (https://developers.pandascore.co).
 * Plano gratuito: partidas (upcoming/running/past), times, jogadores e campeonatos.
 * Estatísticas por jogador exigem o plano "Historical".
 */
const BASE = 'https://api.pandascore.co'

export const hasPandaScore = () => !!process.env.PANDASCORE_TOKEN

const cache = (globalThis as unknown as { __psCache?: Map<string, { at: number; data: unknown }> }).__psCache ?? new Map()
;(globalThis as unknown as { __psCache?: typeof cache }).__psCache = cache

export class PandaScoreError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

/** GET com cache em memória (ttl em segundos) */
/**
 * "início,fim" para range[begin_at]: dos últimos `days` dias até amanhã.
 * Arredondado ao dia para a URL (chave do cache) não mudar a cada chamada.
 */
export function recentRange(days: number) {
  const today = Math.floor(Date.now() / 864e5) * 864e5
  return `${new Date(today - days * 864e5).toISOString()},${new Date(today + 2 * 864e5).toISOString()}`
}

export async function ps<T>(path: string, params: Record<string, string | number> = {}, ttl = 120): Promise<T> {
  const token = process.env.PANDASCORE_TOKEN
  if (!token) throw new PandaScoreError(0, 'PANDASCORE_TOKEN não configurado')
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))
  const url = `${BASE}${path}${qs.size ? `?${qs}` : ''}`
  const hit = cache.get(url)
  if (hit && Date.now() - hit.at < ttl * 1000) return hit.data as T

  let res: Response
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    })
  } catch (e) {
    // timeout/rede: devolve o último valor conhecido, se houver
    if (hit) return hit.data as T
    throw e
  }
  if (!res.ok) {
    // em caso de erro devolve o último valor conhecido, se houver
    if (hit) return hit.data as T
    throw new PandaScoreError(res.status, `PandaScore ${res.status} em ${path}`)
  }
  const data = (await res.json()) as T
  cache.set(url, { at: Date.now(), data })
  return data
}

// ---------------------------------------------------------------- tipos (subset da API)
export interface PSTeam {
  id: number
  name: string
  acronym: string | null
  image_url: string | null
  location: string | null
  players?: PSPlayer[]
}
export interface PSPlayer {
  id: number
  name: string
  first_name: string | null
  last_name: string | null
  image_url: string | null
  nationality: string | null
  role: string | null
  active?: boolean
}
export interface PSMatch {
  id: number
  name: string
  status: 'not_started' | 'running' | 'finished' | 'canceled' | 'postponed'
  begin_at: string | null
  scheduled_at: string | null
  number_of_games: number
  forfeit?: boolean
  videogame?: { slug: string } | null
  winner_id: number | null
  opponents: { type: string; opponent: PSTeam }[]
  results: { team_id: number; score: number }[]
  league: { id: number; name: string; image_url: string | null } | null
  serie: { full_name: string | null; name: string | null } | null
  tournament: { id: number; name: string; tier?: string | null } | null
  streams_list?: { raw_url: string; main: boolean; language: string }[]
  /** mapas da série (posição, status e vencedor) */
  games?: PSGame[]
  modified_at?: string
}
export interface PSGame {
  id: number
  position: number
  status: 'not_started' | 'running' | 'finished' | string
  finished: boolean
  forfeit?: boolean
  winner: { id: number | null; type?: string } | null
  /** nome do mapa (nem todo plano traz) */
  map?: { name?: string | null } | null
  // ---- só nos planos Historical/Live (chegam via DRAFT5) ----
  /** rounds vencidos por time */
  rounds_score?: { team_id: number; score: number }[]
  /** round a round: quem venceu e quem era CT */
  rounds?: { round: number; ct: number; terrorists: number; winner_team: number; winner_side: string; outcome: string }[]
  teams?: { id: number; name: string; acronym: string | null; image_url: string | null }[]
  players?: PSGameStat[]
}
export interface PSGameStat {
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
export interface PSTournament {
  id: number
  videogame?: { slug: string } | null
  name: string
  tier: string | null
  prizepool: string | null
  begin_at: string | null
  end_at: string | null
  league: { name: string; image_url: string | null } | null
  serie: { full_name: string | null } | null
  teams: PSTeam[]
}
