/**
 * Modelo de dados compartilhado (cliente e servidor).
 * O catálogo de times/jogadores é dinâmico: vem da PandaScore (dados reais de CS2)
 * quando há token configurado, ou dos dados fictícios abaixo como fallback.
 */

export type Role = 'IGL' | 'AWP' | 'ENTRY' | 'LURKER' | 'SUPORTE' | 'COACH'

export const ROLE_LABEL: Record<Role, string> = {
  IGL: 'IGL',
  AWP: 'AWPer',
  ENTRY: 'Entry',
  LURKER: 'Lurker',
  SUPORTE: 'Suporte',
  COACH: 'Coach',
}

export const ROLE_SHORT: Record<Role, string> = {
  IGL: 'IGL',
  AWP: 'AWP',
  ENTRY: 'ENT',
  LURKER: 'LRK',
  SUPORTE: 'SUP',
  COACH: 'TEC',
}

export interface Team {
  id: string
  name: string
  tag: string
  color: string
  color2: string
  rank: number
  /** logo oficial (PandaScore) */
  logo?: string | null
  location?: string | null
}

export interface Player {
  id: string
  nick: string
  name: string
  teamId: string
  role: Role
  price: number
  /** média de pontos por mapa */
  avg: number
  /** força relativa usada no simulador (0.6 – 1.4) */
  skill: number
  country: string
  /** foto oficial (PandaScore). null = sem foto */
  photo?: string | null
  /** crédito/licença da foto, quando a fonte exige */
  photoCredit?: string | null
  /** página externa do jogador (quando houver fonte autorizada) */
  wiki?: string | null
  /** true quando o time do jogador foi conferido em uma segunda fonte */
  verified?: boolean
  /** a fonte não informa a função: quando true ela foi estimada */
  roleEstimated?: boolean
  /** id do jogador na PandaScore */
  extId?: number
}

export type CatalogSource = 'pandascore' | 'demo'

export interface Catalog {
  source: CatalogSource
  fetchedAt: number
  /** versão do formato do catálogo — muda quando a regra de montagem muda */
  schema?: number
  teams: Team[]
  players: Player[]
}

// ---------------------------------------------------------------- utilidades
export function hash01(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return ((h >>> 0) % 1000) / 1000
}

const ROLE_BASE: Record<Role, number> = { AWP: 1.18, ENTRY: 1.08, LURKER: 1.02, IGL: 0.9, SUPORTE: 0.92, COACH: 1 }

/** força, média e preço de um jogador a partir da função e da força do time (0–1) */
export function ratePlayer(role: Role, teamStrength: number, seed: string) {
  const r = hash01(seed)
  const teamFactor = 0.82 + teamStrength * 0.36
  const skill = +(ROLE_BASE[role] * teamFactor * (0.9 + r * 0.25)).toFixed(3)
  // média esperada com a pontuação por resultado (≈ 8 pts numa derrota, ≈ 19 numa vitória por 2-1)
  const avg = +(7 + Math.min(1, teamStrength) * 9 + r * 2).toFixed(2)
  const price = +(role === 'COACH' ? 4 + skill * 4 : 3 + skill * 9 + r * 2.5).toFixed(2)
  return { skill, avg, price }
}

export const TEAM_PALETTE: [string, string][] = [
  ['#FF6A13', '#7C2D12'],
  ['#94A3B8', '#1E293B'],
  ['#FACC15', '#422006'],
  ['#22D3EE', '#083344'],
  ['#A78BFA', '#2E1065'],
  ['#F472B6', '#500724'],
  ['#E4E4E7', '#3F3F46'],
  ['#4ADE80', '#052E16'],
  ['#60A5FA', '#172554'],
  ['#F87171', '#450A0A'],
]

// ---------------------------------------------------------------- catálogo de demonstração
type Seed = [nick: string, name: string, role: Role, country: string]
const DEMO_TEAMS: Omit<Team, 'color' | 'color2'>[] = [
  { id: 'nova', name: 'Nova Esports', tag: 'NOVA', rank: 1 },
  { id: 'iron', name: 'Ironclad', tag: 'IRON', rank: 2 },
  { id: 'volt', name: 'Volt Gaming', tag: 'VOLT', rank: 3 },
  { id: 'hydra', name: 'Hydra', tag: 'HYD', rank: 4 },
  { id: 'prdx', name: 'Paradox', tag: 'PRDX', rank: 5 },
  { id: 'skr', name: 'Sakura Five', tag: 'SKR', rank: 6 },
  { id: 'ecl', name: 'Eclipse', tag: 'ECL', rank: 7 },
  { id: 'wolf', name: 'Wolfpack', tag: 'WOLF', rank: 8 },
]
const ROSTERS: Record<string, Seed[]> = {
  nova: [['Falke', 'Lukas Brenner', 'IGL', 'DE'], ['Zyro', 'Mateo Ruiz', 'AWP', 'AR'], ['Kova', 'Ivan Kovač', 'ENTRY', 'HR'], ['Mist', 'Pedro Alvim', 'LURKER', 'BR'], ['Brick', 'Tom Hale', 'SUPORTE', 'GB'], ['Gaffer', 'Marco Lenz', 'COACH', 'AT']],
  iron: [['Rook', 'Anders Lund', 'IGL', 'DK'], ['Hawk', 'Mikkel Berg', 'AWP', 'DK'], ['Blitz', 'Jonas Kjær', 'ENTRY', 'DK'], ['Shade', 'Emil Holm', 'LURKER', 'SE'], ['Anvil', 'Nils Dahl', 'SUPORTE', 'NO'], ['Forge', 'Henrik Aas', 'COACH', 'NO']],
  volt: [['Spark', 'Caio Mendes', 'IGL', 'BR'], ['Ampy', 'Rafael Tonin', 'AWP', 'BR'], ['Jolt', 'Diego Sá', 'ENTRY', 'BR'], ['Nyx', 'Lucas Prado', 'LURKER', 'BR'], ['Ohm', 'Bruno Viana', 'SUPORTE', 'BR'], ['Tesla', 'André Lobo', 'COACH', 'BR']],
  hydra: [['Tide', 'Oleg Morozov', 'IGL', 'UA'], ['Reef', 'Artem Savin', 'AWP', 'UA'], ['Surge', 'Danil Orlov', 'ENTRY', 'KZ'], ['Eel', 'Maksim Gor', 'LURKER', 'UA'], ['Kelp', 'Yuri Pavlov', 'SUPORTE', 'LV'], ['Abyss', 'Sergei Volk', 'COACH', 'UA']],
  prdx: [['Loop', 'Hugo Martin', 'IGL', 'FR'], ['Vex', 'Théo Garnier', 'AWP', 'FR'], ['Glitch', 'Nassim Bel', 'ENTRY', 'FR'], ['Echo', 'Louis Roux', 'LURKER', 'BE'], ['Null', 'Enzo Petit', 'SUPORTE', 'FR'], ['Axiom', 'Paul Morel', 'COACH', 'FR']],
  skr: [['Hana', 'Ren Takeda', 'IGL', 'JP'], ['Kaze', 'Jin Park', 'AWP', 'KR'], ['Oni', 'Daichi Mori', 'ENTRY', 'JP'], ['Kage', 'Min-ho Lee', 'LURKER', 'KR'], ['Tsuki', 'Sora Ito', 'SUPORTE', 'JP'], ['Sensei', 'Kenji Sato', 'COACH', 'JP']],
  ecl: [['Umbra', 'Jake Miller', 'IGL', 'US'], ['Corona', 'Ethan Ross', 'AWP', 'CA'], ['Flare', 'Ryan Cole', 'ENTRY', 'US'], ['Penumbra', 'Owen Diaz', 'LURKER', 'US'], ['Halo', 'Liam Ford', 'SUPORTE', 'US'], ['Zenith', 'Mark Lowe', 'COACH', 'US']],
  wolf: [['Alpha', 'Kacper Nowak', 'IGL', 'PL'], ['Fang', 'Tomasz Wilk', 'AWP', 'PL'], ['Howl', 'Piotr Lis', 'ENTRY', 'PL'], ['Moon', 'Adam Mróz', 'LURKER', 'PL'], ['Pack', 'Jan Bór', 'SUPORTE', 'CZ'], ['Den', 'Marek Sowa', 'COACH', 'PL']],
}

export function demoCatalog(): Catalog {
  const teams: Team[] = DEMO_TEAMS.map((t, i) => ({ ...t, color: TEAM_PALETTE[i][0], color2: TEAM_PALETTE[i][1] }))
  const players: Player[] = teams.flatMap((team) =>
    ROSTERS[team.id].map(([nick, name, role, country]) => ({
      id: `${team.id}-${nick.toLowerCase()}`,
      nick,
      name,
      teamId: team.id,
      role,
      country,
      ...ratePlayer(role, 1 - (team.rank - 1) / 8, nick),
    })),
  )
  return { source: 'demo', fetchedAt: Date.now(), teams, players }
}

// ---------------------------------------------------------------- registro em memória
/**
 * Arrays mutáveis trocados no lugar por setCatalog. Ficam em globalThis para que
 * todas as camadas do servidor Next (RSC, rotas de API) compartilhem o mesmo catálogo.
 */
interface Registry {
  teams: Team[]
  players: Player[]
  source: CatalogSource
  teamIndex: Map<string, Team>
  playerIndex: Map<string, Player>
  version: number
}
const G = globalThis as unknown as { __cfcCatalog?: Registry }
const REG: Registry = (G.__cfcCatalog ??= { teams: [], players: [], source: 'demo', teamIndex: new Map(), playerIndex: new Map(), version: 0 })

export const TEAMS: Team[] = REG.teams
export const PLAYERS: Player[] = REG.players

export function setCatalog(c: Pick<Catalog, 'teams' | 'players' | 'source'>) {
  REG.teams.splice(0, REG.teams.length, ...c.teams)
  REG.players.splice(0, REG.players.length, ...c.players)
  REG.teamIndex = new Map(REG.teams.map((t) => [t.id, t]))
  REG.playerIndex = new Map(REG.players.map((p) => [p.id, p]))
  REG.source = c.source
  REG.version++
}
export const catalogSource = () => REG.source
export const catalogVersion = () => REG.version

const FALLBACK_TEAM: Team = { id: '?', name: 'Time', tag: '?', color: '#71717a', color2: '#18181b', rank: 99 }
export const teamById = (id: string) => REG.teamIndex.get(id) ?? FALLBACK_TEAM
export const playerById = (id: string) => REG.playerIndex.get(id)

const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
/** busca sem acento por apelido, nome real ou time */
export function matchesQuery(p: Player, q: string) {
  const needle = fold(q.trim())
  if (!needle) return true
  const t = REG.teamIndex.get(p.teamId)
  return [p.nick, p.name, t?.name ?? '', t?.tag ?? ''].some((x) => fold(x).includes(needle))
}

if (!REG.teams.length) setCatalog(demoCatalog())

// ---------- Formações (equivalente ao 4-3-3 do futebol) ----------
export interface Slot {
  key: string
  role: Role
  /** posição no mapa tático em % */
  x: number
  y: number
}
export interface Formation {
  id: string
  name: string
  desc: string
  slots: Slot[]
}

const coach: Slot = { key: 'coach', role: 'COACH', x: 16, y: 86 }

export const FORMATIONS: Formation[] = [
  {
    id: 'classica',
    name: 'Clássica',
    desc: '1 AWP · 1 Entry · 1 Lurker · IGL · Suporte',
    slots: [
      { key: 's1', role: 'ENTRY', x: 20, y: 18 },
      { key: 's2', role: 'AWP', x: 50, y: 26 },
      { key: 's3', role: 'LURKER', x: 80, y: 18 },
      { key: 's4', role: 'IGL', x: 32, y: 54 },
      { key: 's5', role: 'SUPORTE', x: 68, y: 54 },
      coach,
    ],
  },
  {
    id: 'agressiva',
    name: 'Agressiva',
    desc: '2 Entries · AWP · Lurker · IGL',
    slots: [
      { key: 's1', role: 'ENTRY', x: 22, y: 16 },
      { key: 's2', role: 'ENTRY', x: 50, y: 12 },
      { key: 's3', role: 'LURKER', x: 78, y: 22 },
      { key: 's4', role: 'AWP', x: 50, y: 42 },
      { key: 's5', role: 'IGL', x: 30, y: 62 },
      coach,
    ],
  },
  {
    id: 'double-awp',
    name: 'Double AWP',
    desc: '2 AWPers · Entry · IGL · Suporte',
    slots: [
      { key: 's1', role: 'AWP', x: 22, y: 22 },
      { key: 's2', role: 'ENTRY', x: 50, y: 14 },
      { key: 's3', role: 'AWP', x: 78, y: 22 },
      { key: 's4', role: 'IGL', x: 32, y: 54 },
      { key: 's5', role: 'SUPORTE', x: 68, y: 54 },
      coach,
    ],
  },
]

// ---------- Scouts / pontuação ----------
/**
 * Pontuação 100% baseada em resultados reais (PandaScore).
 * Scouts de rounds/halves só pontuam quando a fonte informa rounds (planos pagos da PandaScore).
 * As fontes gratuitas não têm kills/mortes por jogador, então cada jogador
 * pontua pelo desempenho real do time dele: rounds, halves, mapas e série.
 */
export type Scout = 'RW' | 'RL' | 'HW' | 'MW' | 'ML' | 'SW' | 'ZB'

export const SCOUTS: Record<Scout, { label: string; pts: number; desc: string }> = {
  RW: { label: 'Round vencido', pts: 0.3, desc: 'Cada round que o time venceu' },
  RL: { label: 'Round perdido', pts: -0.1, desc: 'Cada round que o time perdeu' },
  HW: { label: 'Half vencido', pts: 1, desc: 'Venceu um half (TR ou CT), inclusive na prorrogação' },
  MW: { label: 'Mapa vencido', pts: 3, desc: 'Venceu um mapa' },
  ML: { label: 'Mapa perdido', pts: -1, desc: 'Perdeu um mapa' },
  SW: { label: 'Série vencida', pts: 4, desc: 'Venceu a partida (MD1, MD3 ou MD5)' },
  ZB: { label: 'Zebra', pts: 3, desc: 'Venceu a série sendo azarão (odd 2,20 ou maior)' },
}

export const CAPTAIN_MULT = 1.5
export const START_BUDGET = 100

export const MAPS = ['Mirage', 'Inferno', 'Nuke', 'Ancient', 'Anubis', 'Dust2', 'Train']
