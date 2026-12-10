import 'server-only'
import { EventEmitter } from 'node:events'
import { catalogSource, FORMATIONS, MAPS, PLAYERS, TEAMS, playerById, setCatalog, START_BUDGET, teamById } from '@/data/game'
import { lineupScore, matchScouts, priceDelta, round2, scoutPoints } from '@/data/rules'
import type { FeedItem, LeagueRow, LiveMap, Match, PlayerLine, Phase, TeamState, TickPayload, WorldPublic } from '@/data/types'
import { buildCatalog, CATALOG_SCHEMA, loadStoredCatalog, storeCatalog, type CatalogWithPairs, type Pairing } from './catalog'
import { db, kvGet, kvSet } from './db'
import { diffFeed, refreshMatches } from './live'
import { hasPandaScore } from './pandascore'

/** a rodada fecha quando o primeiro jogo real começa; isto é só o mínimo de mercado aberto */
const MIN_OPEN_MS = Number(process.env.MARKET_OPEN_SECONDS ?? 180) * 1000
const CLOSED_MS = 25_000
/** intervalo entre leituras das fontes durante o ao vivo */
const LIVE_POLL_MS = Math.max(30, Number(process.env.LIVE_POLL_SECONDS ?? 60)) * 1000
/** sem partidas reais marcadas: tenta montar a rodada de novo a cada 10 min */
const RETRY_MS = 10 * 60_000
/** ritmo da simulação de teste: um passo a cada 1,2 s, até 4 rounds por passo */
const TEST_TICK_MS = 1200
const TEST_ROUNDS_PER_TICK = 4
const DEMO_CONTROLS = process.env.ALLOW_DEMO_CONTROLS !== 'false'
/** muda quando o formato do mundo salvo muda (força uma rodada nova) */
const WORLD_VERSION = 2

interface World {
  rodada: number
  phase: Phase
  phaseEndsAt: number | null
  matches: Match[]
  prices: Record<string, number>
  variation: Record<string, number>
  points: Record<string, number>
  feed: FeedItem[]
  feedSeq: number
  tickNo: number
  catalogFetchedAt: number
  version?: number
  /** rodada de teste: confrontos e resultados simulados (não vêm das fontes) */
  test?: boolean
  /** partidas cujo desempenho já valorizou/desvalorizou os jogadores nesta rodada */
  valued?: string[]
}

export class GameError extends Error {}

// ------------------------------------------------------------------ helpers
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]
const teamStrength = (teamId: string) => {
  const ps = PLAYERS.filter((p) => p.teamId === teamId && p.role !== 'COACH')
  return ps.length ? ps.reduce((s, p) => s + p.skill, 0) / ps.length : 1
}
/** chance estimada de vitória: só serve para as odds (e para a zebra) */
const winProb = (a: string, b: string) => Math.min(0.78, Math.max(0.22, 0.5 + (teamStrength(a) - teamStrength(b)) * 1.6))
/** MR12: 13 rounds vencem no regulamentar; na prorrogação (blocos de 6), vence quem fizer 4 no bloco */
function mapEnded(a: number, b: number) {
  const played = a + b
  if (played <= 24) return Math.max(a, b) === 13
  const block = Math.floor((played - 25) / 6)
  return Math.max(a, b) - (12 + 3 * block) === 4
}
const weighted = <T,>(items: T[], w: (x: T) => number) => {
  let r = Math.random() * items.reduce((s, x) => s + w(x), 0)
  for (const it of items) if ((r -= w(it)) <= 0) return it
  return items[items.length - 1]
}
const blankLine = (): PlayerLine => ({ k: 0, a: 0, d: 0, dmg: 0, hs: 0, kast: 0, fk: 0, fd: 0 })

/**
 * Stats de um round simulado (só no modo teste): quem matou quem, assistências,
 * dano, headshots, entry kills e KAST de cada jogador.
 */
function simRoundStats(map: LiveMap, teamA: string, teamB: string, aWins: boolean) {
  const rosterOf = (t: string) => PLAYERS.filter((p) => p.teamId === t && p.role !== 'COACH').slice(0, 5)
  const A = rosterOf(teamA)
  const B = rosterOf(teamB)
  if (!A.length || !B.length) return
  const lines = (map.players ??= {})
  for (const p of [...A, ...B]) lines[p.id] ??= blankLine()
  const W = aWins ? A : B
  const L = aWins ? B : A
  const alive = new Set([...A, ...B].map((p) => p.id))
  const touched = new Set<string>()
  // o time que perde o round quase sempre é eliminado; quem vence perde 0–4
  let toKillL = Math.random() < 0.8 ? L.length : Math.max(1, L.length - pick([1, 2]))
  let toKillW = weighted([0, 1, 2, 3, 4], (n) => [0.15, 0.27, 0.27, 0.19, 0.12][n])
  const killPower = (p: (typeof A)[number]) => (p.role === 'AWP' ? 1.35 : p.role === 'ENTRY' ? 1.2 : 1) * p.skill
  let first = true
  let lastVictim: { id: string; team: 'W' | 'L'; killer: string } | null = null
  while (toKillL + toKillW > 0) {
    const wKills = Math.random() < toKillL / (toKillL + toKillW)
    const killers = (wKills ? W : L).filter((p) => alive.has(p.id))
    const victims = (wKills ? L : W).filter((p) => alive.has(p.id))
    if (!killers.length || !victims.length) break
    const killer = weighted(killers, killPower)
    const victim = weighted(victims, (p) => 2 - p.skill)
    alive.delete(victim.id)
    const kl = lines[killer.id]
    const vl = lines[victim.id]
    kl.k++
    kl.dmg += 78 + Math.floor(Math.random() * 22)
    if (Math.random() < 0.45) kl.hs++
    vl.d++
    if (first) {
      kl.fk++
      vl.fd++
      first = false
    }
    touched.add(killer.id)
    // trade: o assassino do companheiro morre logo em seguida
    if (lastVictim && lastVictim.killer === victim.id) touched.add(lastVictim.id)
    lastVictim = { id: victim.id, team: wKills ? 'L' : 'W', killer: killer.id }
    const mates = killers.filter((p) => p.id !== killer.id)
    if (mates.length && Math.random() < 0.38) {
      const as = pick(mates)
      lines[as.id].a++
      lines[as.id].dmg += 25 + Math.floor(Math.random() * 45)
      touched.add(as.id)
    }
    if (wKills) toKillL--
    else toKillW--
  }
  // dano de "chip" (granadas, tiros que não mataram) e KAST
  for (const p of [...A, ...B]) {
    lines[p.id].dmg += Math.floor(Math.random() * 20)
    if (alive.has(p.id)) touched.add(p.id)
    if (touched.has(p.id)) lines[p.id].kast++
  }
}

const emptyLineup = (formationId: string) => Object.fromEntries(FORMATIONS.find((f) => f.id === formationId)!.slots.map((s) => [s.key, null]))
const teamName = (id: string) => teamById(id)?.name ?? id

/** só confrontos reais: cada par vem de uma partida marcada nas fontes */
function matchesFrom(pairs: Pairing[], rodada: number): Match[] {
  return pairs.map((p, i) => {
    const prob = winProb(p.a, p.b)
    return {
      id: `r${rodada}-m${i}`,
      a: p.a,
      b: p.b,
      status: 'upcoming',
      beginAt: p.meta?.beginAt ?? null,
      bestOf: p.meta?.bestOf ?? 1,
      map: '',
      scoreA: 0,
      scoreB: 0,
      round: 0,
      mapsA: 0,
      mapsB: 0,
      maps: [],
      done: false,
      oddA: round2(0.94 / prob),
      oddB: round2(0.94 / (1 - prob)),
      meta: p.meta,
    }
  })
}

/** o mercado fecha no horário do primeiro jogo real da rodada */
function marketCloses(matches: Match[]): number | null {
  const times = matches.map((m) => Date.parse(m.beginAt ?? '')).filter(Number.isFinite)
  return times.length ? Math.max(Date.now() + MIN_OPEN_MS, Math.min(...times)) : null
}

// ------------------------------------------------------------------ times (persistidos)
interface TeamRow {
  user_id: number
  formation_id: string
  lineup: string
  captain_id: string | null
  cash: number
  total: number
  history: string
}
const toTeam = (r: TeamRow): TeamState => ({
  formationId: r.formation_id,
  lineup: JSON.parse(r.lineup),
  captainId: r.captain_id,
  cash: r.cash,
  total: r.total,
  history: JSON.parse(r.history),
})

export function getTeam(userId: number): TeamState {
  const row = db().prepare('SELECT * FROM teams WHERE user_id = ?').get(userId) as TeamRow | undefined
  if (row) return toTeam(row)
  const t: TeamState = { formationId: 'classica', lineup: emptyLineup('classica'), captainId: null, cash: START_BUDGET, total: 0, history: [] }
  saveTeam(userId, t)
  return t
}

function saveTeam(userId: number, t: TeamState) {
  db()
    .prepare(
      `INSERT INTO teams (user_id, formation_id, lineup, captain_id, cash, total, history) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET formation_id=excluded.formation_id, lineup=excluded.lineup, captain_id=excluded.captain_id,
       cash=excluded.cash, total=excluded.total, history=excluded.history`,
    )
    .run(userId, t.formationId, JSON.stringify(t.lineup), t.captainId, round2(t.cash), round2(t.total), JSON.stringify(t.history))
}

const lineupIds = (t: TeamState) => Object.values(t.lineup).filter(Boolean) as string[]

// ------------------------------------------------------------------ motor
const BOT_NAMES: [string, string][] = [
  ['Duda', 'Eco Rush FC'], ['Gui', 'Pistol Round'], ['Bia', 'Smoke Criminal'], ['Rafa', 'Molotov Clube'],
  ['Teté', 'Rush B Sem Parar'], ['Léo', 'Força Save'], ['Nanda', 'Bomba no A'], ['Caio', 'One Tap Gang'],
  ['Mari', 'Ninja Defuse'], ['Vini', 'Deagle Diário'], ['Lu', 'Flashbang Futebol'],
]

class Engine {
  world!: World
  events = new EventEmitter()
  private nextPollAt = 0
  private nextRetryAt = 0
  private busy = false

  async init() {
    let catalog = loadStoredCatalog()
    let sourceChanged = false
    // sem catálogo salvo, catálogo de um formato antigo, ou token configurado mas catálogo de demonstração
    const real = (s?: string) => !!s && s !== 'demo'
    const outdated = !!catalog && real(catalog.source) && catalog.schema !== CATALOG_SCHEMA
    // catálogo de demonstração: tenta de novo a fonte real (PandaScore)
    // e também quando o token da PandaScore passou a existir
    const upgrade = !!catalog && (catalog.source === 'demo' && hasPandaScore())
    if (!catalog || outdated || upgrade) {
      const fresh = await buildCatalog()
      sourceChanged = !!catalog && (fresh.source !== catalog.source || (outdated && real(fresh.source)))
      if (!catalog || sourceChanged) {
        catalog = fresh
        storeCatalog(fresh)
      }
    }
    setCatalog(catalog)
    const loaded = kvGet<World>('world')
    // mundo salvo num formato antigo (rodadas simuladas): descarta e abre uma rodada real
    const saved = loaded && loaded.version === WORLD_VERSION ? loaded : null
    if (loaded && !saved) sourceChanged = true
    // trocou a fonte de dados: abre uma rodada nova com os times reais
    this.world = saved && !sourceChanged ? saved : this.newWorld(loaded ? loaded.rodada + 1 : 1, catalog, saved ?? undefined)
    if (loaded && !saved) this.world.prices = {}
    this.ensurePrices()
    this.ensureBots()
    if (sourceChanged && loaded) {
      this.reconcileTeams(loaded.prices)
      this.shuffleBots()
      this.persist()
    }
    this.nextRetryAt = Date.now() + RETRY_MS
    this.events.setMaxListeners(1000)
    setInterval(() => void this.loop(), 400)
    console.log(`[engine] rodada ${this.world.rodada} · fase ${this.world.phase} · fonte ${catalog.source}`)
  }

  private newWorld(rodada: number, catalog: CatalogWithPairs, prev?: World): World {
    const matches = matchesFrom(catalog.pairs, rodada)
    return {
      rodada,
      phase: 'aberto',
      phaseEndsAt: marketCloses(matches),
      matches,
      prices: prev?.prices ?? {},
      variation: prev?.variation ?? {},
      points: {},
      valued: [],
      feed: [],
      feedSeq: prev?.feedSeq ?? 0,
      tickNo: prev?.tickNo ?? 0,
      catalogFetchedAt: catalog.fetchedAt,
      version: WORLD_VERSION,
    }
  }

  private ensurePrices() {
    for (const p of PLAYERS) if (this.world.prices[p.id] === undefined) this.world.prices[p.id] = p.price
  }

  private persist() {
    kvSet('world', this.world)
  }

  // ---------------------------------------------------------------- loop
  private async loop() {
    if (this.busy) return
    this.busy = true
    try {
      const w = this.world
      const now = Date.now()
      if (w.phase === 'aberto' && w.phaseEndsAt && now >= w.phaseEndsAt) this.start()
      else if (w.phase === 'aberto' && !w.matches.length && now >= this.nextRetryAt) await this.retryRound()
      else if (w.phase === 'aovivo' && w.test && now >= this.nextPollAt) this.simulateTick()
      else if (w.phase === 'aovivo' && now >= this.nextPollAt) await this.poll()
      else if (w.phase === 'encerrado' && w.phaseEndsAt && now >= w.phaseEndsAt) await this.next()
    } catch (e) {
      console.error('[engine] erro no loop', e)
    } finally {
      this.busy = false
    }
  }

  publicWorld(): WorldPublic {
    const w = this.world
    return {
      rodada: w.rodada,
      phase: w.phase,
      phaseEndsAt: w.phaseEndsAt,
      matches: w.matches,
      prices: w.prices,
      variation: w.variation,
      points: w.points,
      feed: w.feed.slice(0, 40),
      tickNo: w.tickNo,
      source: catalogSource(),
      catalogFetchedAt: w.catalogFetchedAt,
      demoControls: DEMO_CONTROLS,
      test: !!w.test,
    }
  }

  private broadcastWorld() {
    this.events.emit('world', this.publicWorld())
  }

  // ---------------------------------------------------------------- fases
  start() {
    if (this.world.phase !== 'aberto') return
    if (!this.world.matches.length) return
    if (this.world.test) return this.testSimulate()
    Object.assign(this.world, { phase: 'aovivo', phaseEndsAt: null, points: {}, feed: [], variation: {}, valued: [] })
    this.nextPollAt = Date.now()
    this.persist()
    this.broadcastWorld()
  }

  finish() {
    const w = this.world
    if (w.phase !== 'aovivo') return
    const d = db()
    // pontuação de todos os clubes
    const rows = d.prepare('SELECT * FROM teams').all() as unknown as TeamRow[]
    for (const r of rows) {
      const t = toTeam(r)
      const pts = lineupScore(lineupIds(t), t.captainId, w.points)
      t.total = round2(t.total + pts)
      t.history = [...t.history, { rodada: w.rodada, pts }].slice(-30)
      saveTeam(r.user_id, t)
    }
    // valorização das partidas que ainda não foram precificadas (ex.: encerradas no meio)
    for (const m of w.matches) this.valorize(m)
    Object.assign(w, { phase: 'encerrado', phaseEndsAt: Date.now() + CLOSED_MS })
    // encerrada antes do fim (controle manual): o que não terminou fica sem resultado
    w.matches = w.matches.map((m) => (m.done ? m : { ...m, done: true, status: m.status === 'finished' ? m.status : 'void' }))
    this.persist()
    this.broadcastWorld()
  }

  /** abre a próxima rodada; renova o catálogo (partidas reais novas) */
  async next() {
    const prev = this.world
    if (prev.phase !== 'encerrado') return
    const stored = loadStoredCatalog()
    let catalog = stored!
    // sempre remonta: os confrontos da nova rodada precisam ser jogos reais que ainda não começaram
    {
      const fresh = await buildCatalog()
      // falha momentânea da API: mantém os elencos reais em vez de cair para a demonstração
      if (!(stored && stored.source !== 'demo' && fresh.source === 'demo')) {
        catalog = fresh
        storeCatalog(catalog)
      }
    }
    setCatalog(catalog)
    this.world = this.newWorld(prev.rodada + 1, catalog, prev)
    this.ensurePrices()
    this.reconcileTeams(prev.prices)
    this.shuffleBots()
    this.persist()
    this.broadcastWorld()
  }

  /** jogadores que saíram do catálogo são vendidos pelo último preço */
  private reconcileTeams(oldPrices: Record<string, number>) {
    const rows = db().prepare('SELECT * FROM teams').all() as unknown as TeamRow[]
    for (const r of rows) {
      const t = toTeam(r)
      let changed = false
      for (const [k, pid] of Object.entries(t.lineup)) {
        if (pid && !playerById(pid)) {
          t.cash = round2(t.cash + (oldPrices[pid] ?? 0))
          t.lineup[k] = null
          if (t.captainId === pid) t.captainId = null
          changed = true
        }
      }
      if (changed) saveTeam(r.user_id, t)
    }
  }

  /** sem partidas reais marcadas na hora de abrir a rodada: tenta de novo mais tarde */
  private async retryRound() {
    this.nextRetryAt = Date.now() + RETRY_MS
    const fresh = await buildCatalog()
    if (!fresh.pairs.length) return
    storeCatalog(fresh)
    setCatalog(fresh)
    const prev = this.world
    this.world = this.newWorld(prev.rodada, fresh, prev)
    this.ensurePrices()
    this.reconcileTeams(prev.prices)
    this.persist()
    this.broadcastWorld()
  }

  // ---------------------------------------------------------------- leitura real das partidas
  private async poll() {
    const w = this.world
    this.nextPollAt = Date.now() + LIVE_POLL_MS
    const prev = w.matches
    let next: Match[]
    try {
      next = await refreshMatches(prev, teamName)
    } catch (e) {
      console.warn('[engine] fontes indisponíveis nesta leitura:', (e as Error).message)
      return
    }
    if (this.world !== w || w.phase !== 'aovivo') return
    const fresh = diffFeed(prev, next, teamName, () => ++w.feedSeq)
    this.applyMatches(next, fresh.reverse())
  }

  /** atualiza partidas, recalcula os pontos pelos scouts e avisa os clientes */
  private applyMatches(next: Match[], fresh: FeedItem[]) {
    const w = this.world
    w.matches = next
    w.tickNo++

    // cada jogador recebe os scouts do próprio time
    const points: Record<string, number> = {}
    for (const m of next) {
      if (m.status === 'void') continue
      for (const side of ['a', 'b'] as const) {
        const pts = scoutPoints(matchScouts(m, side))
        for (const p of PLAYERS) if (p.teamId === m[side]) points[p.id] = pts
      }
    }
    const pulses: Record<string, number> = {}
    for (const [id, v] of Object.entries(points)) {
      const d = round2(v - (w.points[id] ?? 0))
      if (d) pulses[id] = d
    }
    w.points = points
    w.feed = [...fresh, ...w.feed].slice(0, 60)
    // cada partida que termina já valoriza/desvaloriza os jogadores dela
    let priced = false
    for (const m of next) if (m.done && this.valorize(m)) priced = true
    const payload: TickPayload = { tickNo: w.tickNo, matches: w.matches, points: w.points, pulses, feed: fresh }
    this.events.emit('tick', payload)
    this.persist()
    if (w.matches.every((m) => m.done)) this.finish()
    else if (priced) this.broadcastWorld()
  }

  /**
   * Aplica a variação de preço pelo desempenho na partida (uma vez por partida).
   * Só conta partida com resultado real: série encerrada ou ao menos um mapa terminado.
   */
  private valorize(m: Match) {
    const w = this.world
    w.valued ??= []
    if (w.valued.includes(m.id) || m.status === 'void') return false
    if (m.status !== 'finished' && !m.maps.some((x) => x.status === 'finished')) return false
    w.valued.push(m.id)
    const ins = db().prepare('INSERT OR REPLACE INTO player_rounds (rodada, player_id, pts) VALUES (?, ?, ?)')
    for (const p of PLAYERS) {
      if (p.teamId !== m.a && p.teamId !== m.b) continue
      const got = w.points[p.id] ?? 0
      ins.run(w.rodada, p.id, got)
      const v = priceDelta(p, got)
      w.variation[p.id] = v
      w.prices[p.id] = round2(Math.max(2, (w.prices[p.id] ?? p.price) + v))
    }
    return true
  }

  // ---------------------------------------------------------------- modo de teste
  /** abre uma rodada de teste: todos os times do catálogo se enfrentam e o mercado fica aberto até simular */
  testOpen() {
    const prev = this.world
    const teams = [...TEAMS].sort((a, b) => a.rank - b.rank)
    const pairs: Pairing[] = []
    for (let i = 0; i + 1 < teams.length; i += 2) {
      pairs.push({ a: teams[i].id, b: teams[i + 1].id, meta: { tournament: 'Rodada de teste', league: 'Simulação', bestOf: i < 8 ? 3 : 1 } })
    }
    const rodada = prev.phase === 'encerrado' ? prev.rodada + 1 : prev.rodada
    this.world = { ...this.newWorld(rodada, { ...(loadStoredCatalog() as CatalogWithPairs), pairs }, prev), phaseEndsAt: null, test: true }
    this.ensurePrices()
    this.persist()
    this.broadcastWorld()
  }

  /** começa a simular a rodada de teste (precisa estar com o mercado de teste aberto) */
  testSimulate() {
    const w = this.world
    if (!w.test || w.phase !== 'aberto') throw new GameError('Abra o mercado de teste antes de simular.')
    Object.assign(w, { phase: 'aovivo', phaseEndsAt: null, points: {}, feed: [], variation: {}, valued: [] })
    w.matches = w.matches.map((m) => ({ ...m, status: 'live', beginAt: new Date().toISOString() }))
    this.nextPollAt = Date.now() + 600
    this.persist()
    this.broadcastWorld()
  }

  /** um passo da simulação: alguns rounds em cada partida, com as regras do MR12 */
  private simulateTick() {
    const w = this.world
    this.nextPollAt = Date.now() + TEST_TICK_MS
    const feed: FeedItem[] = []
    const say = (m: Match, text: string) => feed.push({ id: ++w.feedSeq, matchId: m.id, text: `[TESTE] ${text}` })
    const next = w.matches.map((m0) => {
      if (m0.done) return m0
      const m: Match = {
        ...m0,
        maps: m0.maps.map((x) => ({
          ...x,
          halves: x.halves.map((h) => [...h] as [number, number]),
          players: x.players ? Object.fromEntries(Object.entries(x.players).map(([k, v]) => [k, { ...v }])) : undefined,
        })),
      }
      const pA = winProb(m.a, m.b)
      for (let r = 0; r < TEST_ROUNDS_PER_TICK && !m.done; r++) {
        let map = m.maps.find((x) => x.status === 'live')
        if (!map) {
          const used = new Set(m.maps.map((x) => x.name))
          map = { name: pick(MAPS.filter((x) => !used.has(x))), a: 0, b: 0, halves: [[0, 0]], status: 'live' } as LiveMap
          m.maps.push(map)
        }
        // um round: o favorito vence mais, mas com bastante variação
        const aWins = Math.random() < 0.5 + (pA - 0.5) * 0.6
        simRoundStats(map, m.a, m.b, aWins)
        const played = map.a + map.b
        // halves: 12 rounds cada no regulamentar, 3 em cada half da prorrogação
        const halfIdx = played < 24 ? Math.floor(played / 12) : 2 + Math.floor((played - 24) / 3)
        while (map.halves.length <= halfIdx) map.halves.push([0, 0])
        map.halves[halfIdx][aWins ? 0 : 1]++
        if (aWins) map.a++
        else map.b++
        const ended = mapEnded(map.a, map.b)
        m.map = map.name
        m.scoreA = map.a
        m.scoreB = map.b
        m.round = map.a + map.b
        if (ended) {
          map.status = 'finished'
          map.winner = map.a > map.b ? 'a' : 'b'
          if (map.winner === 'a') m.mapsA++
          else m.mapsB++
          const wn = teamName(map.winner === 'a' ? m.a : m.b)
          say(m, `${wn} venceu a ${map.name} por ${Math.max(map.a, map.b)}–${Math.min(map.a, map.b)}`)
          if (Math.max(m.mapsA, m.mapsB) > m.bestOf / 2) {
            m.status = 'finished'
            m.done = true
            say(m, `${teamName(m.mapsA > m.mapsB ? m.a : m.b)} venceu a série ${Math.max(m.mapsA, m.mapsB)}–${Math.min(m.mapsA, m.mapsB)}`)
          }
        }
      }
      return m
    })
    this.applyMatches(next, feed.reverse())
  }

  // ---------------------------------------------------------------- ações do técnico
  teamAction(userId: number, action: TeamAction): TeamState {
    const w = this.world
    if (w.phase !== 'aberto') throw new GameError('Mercado fechado: aguarde a próxima rodada.')
    const t = getTeam(userId)
    const price = (id: string) => w.prices[id] ?? playerById(id)?.price ?? 0

    switch (action.type) {
      case 'formation': {
        const f = FORMATIONS.find((x) => x.id === action.id)
        if (!f) throw new GameError('Formação inválida.')
        const pool = lineupIds(t)
        const lineup: Record<string, string | null> = {}
        const used = new Set<string>()
        for (const s of f.slots) {
          const match = pool.find((id) => !used.has(id) && playerById(id)?.role === s.role)
          lineup[s.key] = match ?? null
          if (match) used.add(match)
        }
        t.cash = round2(t.cash + pool.filter((id) => !used.has(id)).reduce((s, id) => s + price(id), 0))
        t.formationId = f.id
        t.lineup = lineup
        if (t.captainId && !used.has(t.captainId)) t.captainId = null
        break
      }
      case 'buy': {
        const slot = FORMATIONS.find((f) => f.id === t.formationId)!.slots.find((s) => s.key === action.slot)
        const p = playerById(action.playerId)
        if (!slot || !p) throw new GameError('Jogador ou posição inválida.')
        if (p.role !== slot.role) throw new GameError(`Esta posição é de ${slot.role}.`)
        if (lineupIds(t).includes(p.id)) throw new GameError('Jogador já está no seu time.')
        const prev = t.lineup[action.slot]
        const refund = prev ? price(prev) : 0
        if (t.cash + refund < price(p.id)) throw new GameError('Saldo insuficiente.')
        t.cash = round2(t.cash + refund - price(p.id))
        t.lineup[action.slot] = p.id
        if (t.captainId === prev) t.captainId = null
        break
      }
      case 'sell': {
        const prev = t.lineup[action.slot]
        if (!prev) throw new GameError('Posição vazia.')
        t.cash = round2(t.cash + price(prev))
        t.lineup[action.slot] = null
        if (t.captainId === prev) t.captainId = null
        break
      }
      case 'captain': {
        if (!lineupIds(t).includes(action.playerId)) throw new GameError('O capitão precisa estar escalado.')
        if (playerById(action.playerId)?.role === 'COACH') throw new GameError('O coach não pode ser capitão.')
        t.captainId = action.playerId
        break
      }
      case 'autofill':
        this.autofill(t, 'best')
        break
    }
    saveTeam(userId, t)
    return t
  }

  private autofill(t: TeamState, mode: 'best' | 'random') {
    const w = this.world
    const price = (id: string) => w.prices[id] ?? 0
    const f = FORMATIONS.find((x) => x.id === t.formationId)!
    const empty = f.slots.filter((s) => !t.lineup[s.key])
    const cheapest = (role: string) => Math.min(...PLAYERS.filter((p) => p.role === role).map((p) => price(p.id)))
    empty.forEach((s, i) => {
      const reserve = empty.slice(i + 1).reduce((sum, x) => sum + cheapest(x.role), 0)
      const fair = t.cash - reserve
      const target = t.cash / (empty.length - i) + (fair - t.cash / (empty.length - i)) * 0.35
      const pool = PLAYERS.filter((p) => p.role === s.role && !Object.values(t.lineup).includes(p.id))
      const options = pool.filter((p) => price(p.id) <= Math.min(fair, target))
      const choice =
        mode === 'random' ? (options.length ? pick(options) : undefined) : options.sort((a, b) => b.avg - a.avg)[0]
      const fallback = pool.filter((p) => price(p.id) <= fair).sort((a, b) => price(a.id) - price(b.id))[0]
      const c = choice ?? fallback
      if (c) {
        t.lineup[s.key] = c.id
        t.cash = round2(t.cash - price(c.id))
      }
    })
    if (!t.captainId) {
      const best = lineupIds(t)
        .filter((id) => playerById(id)?.role !== 'COACH')
        .sort((a, b) => (playerById(b)?.avg ?? 0) - (playerById(a)?.avg ?? 0))[0]
      t.captainId = best ?? null
    }
  }

  // ---------------------------------------------------------------- bots e liga
  private ensureBots() {
    const d = db()
    const count = (d.prepare('SELECT COUNT(*) as n FROM users WHERE is_bot = 1').get() as { n: number }).n
    if (count > 0) return
    const ins = d.prepare('INSERT INTO users (name, email, club, is_bot, created_at) VALUES (?, ?, ?, 1, ?)')
    BOT_NAMES.forEach(([name, club], i) => {
      const id = Number(ins.run(name, `bot-${i}@clutchfc.local`, club, Date.now()).lastInsertRowid)
      const t: TeamState = { formationId: 'classica', lineup: emptyLineup('classica'), captainId: null, cash: START_BUDGET, total: round2(rand(40, 160)), history: [] }
      this.autofill(t, 'random')
      saveTeam(id, t)
    })
  }

  private shuffleBots() {
    const bots = db().prepare('SELECT user_id FROM teams JOIN users ON users.id = teams.user_id WHERE users.is_bot = 1').all() as { user_id: number }[]
    for (const { user_id } of bots) {
      const t = getTeam(user_id)
      const refund = lineupIds(t).reduce((s, id) => s + (this.world.prices[id] ?? 0), 0)
      t.cash = round2(Math.max(START_BUDGET, t.cash + refund))
      t.lineup = emptyLineup(t.formationId)
      t.captainId = null
      this.autofill(t, 'random')
      saveTeam(user_id, t)
    }
  }

  league(meId: number | null): LeagueRow[] {
    const rows = db()
      .prepare('SELECT t.*, u.name, u.club, u.is_bot FROM teams t JOIN users u ON u.id = t.user_id')
      .all() as unknown as (TeamRow & { name: string; club: string; is_bot: number })[]
    const live = this.world.phase === 'aovivo'
    return rows
      .map((r) => {
        const t = toTeam(r)
        return {
          userId: r.user_id,
          name: r.name,
          club: r.club,
          total: t.total,
          partial: live ? lineupScore(lineupIds(t), t.captainId, this.world.points) : 0,
          bot: !!r.is_bot,
          me: r.user_id === meId,
        }
      })
      .sort((a, b) => b.total + b.partial - (a.total + a.partial))
      .slice(0, 100)
  }

  /** controles manuais: fechar o mercado já / encerrar a rodada com o que as fontes tiverem */
  control(action: 'start' | 'finish' | 'next' | 'test-open' | 'test-sim') {
    if (!DEMO_CONTROLS) throw new GameError('Controles de demonstração desativados.')
    if (action === 'test-open') this.testOpen()
    if (action === 'test-sim') this.testSimulate()
    if (action === 'start') this.start()
    if (action === 'finish') this.finish()
    if (action === 'next') {
      if (this.world.phase === 'encerrado') this.world.phaseEndsAt = Date.now()
    }
  }
}

export type TeamAction =
  | { type: 'formation'; id: string }
  | { type: 'buy'; slot: string; playerId: string }
  | { type: 'sell'; slot: string }
  | { type: 'captain'; playerId: string }
  | { type: 'autofill' }

// ------------------------------------------------------------------ singleton (sobrevive ao HMR)
const g = globalThis as unknown as { __cfcEngine?: Promise<Engine> }

export function engine(): Promise<Engine> {
  if (!g.__cfcEngine) {
    g.__cfcEngine = (async () => {
      const e = new Engine()
      await e.init()
      return e
    })()
  }
  return g.__cfcEngine
}
