/** Tipos trocados entre o servidor (Node) e o cliente. */
import type { Catalog, Scout } from './game'

export type Phase = 'aberto' | 'aovivo' | 'encerrado'

export interface MatchMeta {
  /** id da partida real na PandaScore */
  extId?: number
  name?: string
  tournament?: string
  league?: string
  leagueLogo?: string | null
  beginAt?: string | null
  bestOf?: number
}

export interface Match {
  id: string
  a: string
  b: string
  map: string
  scoreA: number
  scoreB: number
  round: number
  done: boolean
  oddA: number
  oddB: number
  meta?: MatchMeta
}

export interface FeedItem {
  id: number
  matchId: string
  playerId?: string
  text: string
  scout?: Scout
  pts?: number
}

export interface WorldPublic {
  rodada: number
  phase: Phase
  phaseEndsAt: number | null
  matches: Match[]
  prices: Record<string, number>
  variation: Record<string, number>
  points: Record<string, number>
  feed: FeedItem[]
  tickNo: number
  speed: number
  source: Catalog['source']
  catalogFetchedAt: number
  demoControls: boolean
}

export interface TickPayload {
  tickNo: number
  matches: Match[]
  points: Record<string, number>
  pulses: Record<string, number>
  feed: FeedItem[]
}

export interface PublicUser {
  id: number
  name: string
  email: string
  club: string
  guest: boolean
}

export interface TeamState {
  formationId: string
  lineup: Record<string, string | null>
  captainId: string | null
  cash: number
  total: number
  history: { rodada: number; pts: number }[]
}

export interface LeagueRow {
  userId: number
  name: string
  club: string
  total: number
  partial: number
  bot: boolean
  me: boolean
}

export interface EsportsTeam {
  id: number | string
  name: string
  acronym: string | null
  logo: string | null
}

export interface EsportsMatch {
  id: number | string
  name: string
  status: 'not_started' | 'running' | 'finished' | 'canceled' | 'postponed'
  beginAt: string | null
  bestOf: number
  teams: [EsportsTeam | null, EsportsTeam | null]
  score: [number, number]
  winnerId: number | string | null
  league: string
  leagueLogo: string | null
  tournament: string
  serie: string
  stream: string | null
}

export interface EsportsTournament {
  id: number | string
  name: string
  league: string
  leagueLogo: string | null
  serie: string
  tier: string | null
  prizepool: string | null
  beginAt: string | null
  endAt: string | null
  teams: EsportsTeam[]
  status: 'running' | 'upcoming'
}

export interface EsportsFeed {
  source: Catalog['source']
  fetchedAt: number
  running: EsportsMatch[]
  upcoming: EsportsMatch[]
  past: EsportsMatch[]
  tournaments: EsportsTournament[]
}

export interface PlayerDetail {
  playerId: string
  fantasy: { rodada: number; pts: number }[]
  stats: { label: string; value: string }[] | null
  statsNote: string | null
}
