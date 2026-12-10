/** Tipos trocados entre o servidor (Node) e o cliente. */
import type { Catalog, Scout } from './game'

export type Phase = 'aberto' | 'aovivo' | 'encerrado'

export interface MatchMeta {
  /** id da partida real na PandaScore */
  extId?: number
  /** página externa com mapas e rounds desta partida (reservado) */
  lpPage?: string | null
  name?: string
  tournament?: string
  league?: string
  leagueLogo?: string | null
  beginAt?: string | null
  bestOf?: number
}

/** linha de um jogador no scoreboard de um mapa */
export interface PlayerLine {
  k: number
  a: number
  d: number
  /** dano total */
  dmg: number
  /** kills com headshot */
  hs: number
  /** rounds com kill, assist, sobrevivência ou trade (KAST) */
  kast: number
  /** primeiro abate do round / primeira morte */
  fk: number
  fd: number
}

export interface LiveMap {
  /** stats individuais por jogador (só quando a fonte informa — hoje, apenas na rodada de teste) */
  players?: Record<string, PlayerLine>
  name: string
  a: number
  b: number
  /** rounds por half (regulamentar e prorrogações) */
  halves: [number, number][]
  status: 'upcoming' | 'live' | 'finished' | 'skipped'
  /** vencedor do mapa quando uma fonte confirma o fim antes de o placar de rounds chegar */
  winner?: 'a' | 'b'
  /** placar de rounds incompleto (o mapa acabou, mas a fonte de rounds ainda não lançou tudo) */
  partial?: boolean
  /** fontes discordam sobre este mapa: não pontua até baterem */
  disputed?: boolean
}

export type MatchStatus = 'upcoming' | 'live' | 'finished' | 'void'

/** partida real da rodada, com o estado vindo das fontes */
export interface Match {
  id: string
  a: string
  b: string
  status: MatchStatus
  beginAt: string | null
  bestOf: number
  /** mapa atual (ou o último jogado) */
  map: string
  /** placar de rounds do mapa atual */
  scoreA: number
  scoreB: number
  /** rounds jogados no mapa atual */
  round: number
  /** mapas vencidos na série */
  mapsA: number
  mapsB: number
  maps: LiveMap[]
  done: boolean
  oddA: number
  oddB: number
  /** onde conferir a partida */
  url?: string | null
  /** última vez que a fonte respondeu */
  syncedAt?: number | null
  /** fontes que confirmaram o estado atual */
  sources?: string[]
  /** divergência entre as fontes (descrição); enquanto existir, o trecho divergente não pontua */
  conflict?: string | null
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
  source: Catalog['source']
  catalogFetchedAt: number
  demoControls: boolean
  /** rodada de teste (resultados simulados) */
  test?: boolean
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
  /** de onde veio a partida */
  source?: 'pandascore' | 'demo'
  /** placar conferido nas duas fontes: true confere, false diverge, ausente = sem par para comparar */
  verified?: boolean
  /** placar de rounds de cada mapa (DRAFT5); a = teams[0], b = teams[1] */
  maps?: { name: string; a: number; b: number; status: 'not_started' | 'running' | 'finished' }[]
}

export interface EsportsTournament {
  id: number | string
  name: string
  league: string
  leagueLogo: string | null
  serie: string
  tier: string | null
  prizepool: string | null
  /** premiação convertida para dólar (aprox.), usada na ordenação */
  prizeUsd: number | null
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
  /** a fonte falhou nesta leitura: são os últimos dados reais conhecidos (ou nenhum) */
  stale?: boolean
}

export interface PlayerDetail {
  playerId: string
  fantasy: { rodada: number; pts: number }[]
  stats: { label: string; value: string }[] | null
  statsNote: string | null
}

/** detalhes de uma partida real do circuito (tela Partidas) */
export interface EsportsMatchDetail {
  matchId: number | string
  games: {
    position: number
    status: 'not_started' | 'running' | 'finished'
    winnerId: number | string | null
    minutes: number | null
    /** nome do mapa e rounds por time (id da PandaScore), quando o DRAFT5 informa */
    map?: string | null
    rounds?: Record<string, number> | null
  }[]
  rosters: {
    teamId: number | string
    players: {
      extId: number | string
      /** id no catálogo do Clutch FC, quando o jogador está no mercado */
      playerId: string | null
      nick: string
      name: string
      photo: string | null
      country: string | null
    }[]
  }[]
}

// ---------- social: amigos, comunidades, perfil ----------
export type Relation = 'me' | 'friend' | 'incoming' | 'outgoing' | 'none'

export interface SocialUser {
  userId: number
  name: string
  club: string
  total: number
  /** parcial da rodada ao vivo */
  partial: number
  /** pontos da última rodada encerrada */
  lastPts: number | null
  bot: boolean
}

export interface FriendsPayload {
  friends: SocialUser[]
  incoming: SocialUser[]
  outgoing: SocialUser[]
}

export interface Community {
  id: number
  name: string
  code: string
  ownerId: number
  createdAt: number
  members: SocialUser[]
}

export interface Profile extends SocialUser {
  since: number
  relation: Relation
  position: number | null
  friendCount: number
  history: { rodada: number; pts: number }[]
  best: number | null
  avg: number | null
  /** null enquanto o mercado está aberto (escalação dos outros fica oculta) */
  lineup: {
    formationId: string
    formationName: string
    captainId: string | null
    slots: { key: string; role: string; playerId: string | null }[]
  } | null
}

// ---------- stats reais por jogador (DRAFT5, acesso autorizado) ----------
export interface RealPlayerLine {
  /** id do jogador na PandaScore (o mesmo do catálogo) */
  extId: number
  /** id no catálogo do Clutch FC, quando o jogador está no mercado */
  playerId: string | null
  nick: string
  photo: string | null
  teamExtId: number
  k: number
  a: number
  d: number
  hs: number
  adr: number
  kast: number
  rating: number
  /** primeiros abates − primeiras mortes */
  fkDiff: number
  flashAssists: number
}

export interface RealGame {
  id: number
  position: number
  map: string
  status: 'not_started' | 'running' | 'finished'
  /** rounds vencidos por time (id da PandaScore) */
  score: Record<string, number>
  winnerExtId: number | null
  players: RealPlayerLine[]
}

export interface RealMatchStats {
  /** id da partida na PandaScore */
  matchId: number
  source: 'draft5'
  url: string
  fetchedAt: number
  /** partida encerrada com stats completas: não muda mais */
  final: boolean
  teams: { extId: number; name: string; acronym: string | null; logo: string | null }[]
  games: RealGame[]
}
