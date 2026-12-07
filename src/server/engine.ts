import 'server-only'
import { EventEmitter } from 'node:events'
import {
  catalogSource,
  FORMATIONS,
  MAPS,
  PLAYERS,
  playerById,
  SCOUTS,
  setCatalog,
  START_BUDGET,
  type Player,
  type Scout,
} from '@/data/game'
import { lineupScore, minToValorize, round2 } from '@/data/rules'
import type { FeedItem, LeagueRow, Match, Phase, TeamState, TickPayload, WorldPublic } from '@/data/types'
import { buildCatalog, CATALOG_SCHEMA, loadStoredCatalog, storeCatalog, type CatalogWithPairs, type Pairing } from './catalog'
import { db, kvGet, kvSet } from './db'
import { hasPandaScore } from './pandascore'

const OPEN_MS = Number(process.env.MARKET_OPEN_SECONDS ?? 180) * 1000
const CLOSED_MS = 25_000
const BASE_TICK_MS = 2200
const DEMO_CONTROLS = process.env.ALLOW_DEMO_CONTROLS !== 'false'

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
  speed: number
  catalogFetchedAt: number
}

export class GameError extends Error {}

// ------------------------------------------------------------------ helpers
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]
function weighted<T>(items: T[], w: (t: T) => number): T {
  const total = items.reduce((s, i) => s + w(i), 0)
  let r = Math.random() * total
  for (const it of items) {
    r -= w(it)
    if (r <= 0) return it
  }
  return items[items.length - 1]
}
const teamStrength = (teamId: string) => {
  const ps = PLAYERS.filter((p) => p.teamId === teamId && p.role !== 'COACH')
  return ps.length ? ps.reduce((s, p) => s + p.skill, 0) / ps.length : 1
}
const winProb = (a: string, b: string) => Math.min(0.78, Math.max(0.22, 0.5 + (teamStrength(a) - teamStrength(b)) * 1.6))
const emptyLineup = (formationId: string) => Object.fromEntries(FORMATIONS.find((f) => f.id === formationId)!.slots.map((s) => [s.key, null]))

function matchesFrom(pairs: Pairing[], rodada: number): Match[] {
  return pairs.map((p, i) => {
    const prob = winProb(p.a, p.b)
    return {
      id: `r${rodada}-m${i}`,
      a: p.a,
      b: p.b,
      map: MAPS[(rodada + i * 3) % MAPS.length],
      scoreA: 0,
      scoreB: 0,
      round: 0,
      done: false,
      oddA: round2(0.94 / prob),
      oddB: round2(0.94 / (1 - prob)),
      meta: p.meta,
    }
  })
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
  private nextTickAt = 0
  private busy = false

  async init() {
    let catalog = loadStoredCatalog()
    let sourceChanged = false
    // sem catálogo salvo, catálogo de um formato antigo, ou token configurado mas catálogo de demonstração
    const outdated = !!catalog && catalog.source === 'pandascore' && catalog.schema !== CATALOG_SCHEMA
    if (!catalog || outdated || (hasPandaScore() && catalog.source === 'demo')) {
      const fresh = await buildCatalog()
      sourceChanged = !!catalog && (fresh.source !== catalog.source || (outdated && fresh.source === 'pandascore'))
      if (!catalog || sourceChanged) {
        catalog = fresh
        storeCatalog(fresh)
      }
    }
    setCatalog(catalog)
    const saved = kvGet<World>('world')
    // trocou a fonte de dados: abre uma rodada nova com os times reais
    this.world = saved && !sourceChanged ? saved : this.newWorld(saved ? saved.rodada + 1 : 1, catalog, saved ?? undefined)
    this.ensurePrices()
    this.ensureBots()
    if (sourceChanged && saved) {
      this.reconcileTeams(saved.prices)
      this.shuffleBots()
      this.persist()
    }
    this.events.setMaxListeners(1000)
    setInterval(() => void this.loop(), 400)
    console.log(`[engine] rodada ${this.world.rodada} · fase ${this.world.phase} · fonte ${catalog.source}`)
  }

  private newWorld(rodada: number, catalog: CatalogWithPairs, prev?: World): World {
    return {
      rodada,
      phase: 'aberto',
      phaseEndsAt: Date.now() + OPEN_MS,
      matches: matchesFrom(catalog.pairs, rodada),
      prices: prev?.prices ?? {},
      variation: prev?.variation ?? {},
      points: {},
      feed: [],
      feedSeq: prev?.feedSeq ?? 0,
      tickNo: prev?.tickNo ?? 0,
      speed: prev?.speed ?? 1,
      catalogFetchedAt: catalog.fetchedAt,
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
      else if (w.phase === 'aovivo' && now >= this.nextTickAt) this.tick()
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
      speed: w.speed,
      source: catalogSource(),
      catalogFetchedAt: w.catalogFetchedAt,
      demoControls: DEMO_CONTROLS,
    }
  }

  private broadcastWorld() {
    this.events.emit('world', this.publicWorld())
  }

  // ---------------------------------------------------------------- fases
  start() {
    if (this.world.phase !== 'aberto') return
    Object.assign(this.world, { phase: 'aovivo', phaseEndsAt: null, points: {}, feed: [] })
    this.nextTickAt = Date.now() + 1000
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
    // desempenho por jogador + valorização
    const ins = d.prepare('INSERT OR REPLACE INTO player_rounds (rodada, player_id, pts) VALUES (?, ?, ?)')
    const variation: Record<string, number> = {}
    for (const p of PLAYERS) {
      const got = w.points[p.id] ?? 0
      ins.run(w.rodada, p.id, got)
      const v = round2(Math.max(-2.5, Math.min(3, (got - minToValorize(p)) * 0.14)))
      variation[p.id] = v
      w.prices[p.id] = round2(Math.max(2, (w.prices[p.id] ?? p.price) + v))
    }
    Object.assign(w, { phase: 'encerrado', phaseEndsAt: Date.now() + CLOSED_MS, variation })
    w.matches = w.matches.map((m) => ({ ...m, done: true }))
    this.persist()
    this.broadcastWorld()
  }

  /** abre a próxima rodada; renova o catálogo (partidas reais novas) */
  async next() {
    const prev = this.world
    if (prev.phase !== 'encerrado') return
    const stored = loadStoredCatalog()
    let catalog = stored!
    if (!stored || Date.now() - stored.fetchedAt > 10 * 60_000) {
      const fresh = await buildCatalog()
      // falha momentânea da API: mantém os elencos reais em vez de cair para a demonstração
      if (!(stored?.source === 'pandascore' && fresh.source === 'demo')) {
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

  // ---------------------------------------------------------------- simulação de um round
  private tick() {
    const w = this.world
    w.tickNo++
    const pulses: Record<string, number> = {}
    const fresh: FeedItem[] = []
    w.matches = w.matches.map((m) => (m.done ? m : this.simulateRound(m, pulses, fresh)))
    w.feed = [...fresh, ...w.feed].slice(0, 60)
    this.nextTickAt = Date.now() + BASE_TICK_MS / w.speed
    const payload: TickPayload = { tickNo: w.tickNo, matches: w.matches, points: w.points, pulses, feed: fresh }
    this.events.emit('tick', payload)
    if (w.tickNo % 5 === 0) this.persist()
    if (w.matches.every((m) => m.done)) this.finish()
  }

  private simulateRound(m: Match, pulses: Record<string, number>, feed: FeedItem[]): Match {
    const w = this.world
    const tA = PLAYERS.filter((p) => p.teamId === m.a && p.role !== 'COACH')
    const tB = PLAYERS.filter((p) => p.teamId === m.b && p.role !== 'COACH')
    const coachA = PLAYERS.find((p) => p.teamId === m.a && p.role === 'COACH')
    const coachB = PLAYERS.find((p) => p.teamId === m.b && p.role === 'COACH')
    const aWins = Math.random() < winProb(m.a, m.b) + (Math.random() - 0.5) * 0.1
    const W = aWins ? tA : tB
    const L = aWins ? tB : tA
    const roundNo = m.round + 1
    const tSideIsA = roundNo <= 12

    const events: { p: Player; s: Scout }[] = []
    const add = (p: Player | undefined, s: Scout) => p && events.push({ p, s })

    const loserDeaths = Math.random() < 0.82 ? 5 : pick([3, 4])
    const winnerDeaths = weighted([0, 1, 2, 3, 4], (n) => [0.14, 0.26, 0.27, 0.2, 0.13][n])
    const aliveW = new Set(W.map((p) => p.id))
    const aliveL = new Set(L.map((p) => p.id))
    const kills: Record<string, number> = {}
    const killW = (p: Player) => (p.role === 'AWP' ? 1.35 : p.role === 'ENTRY' ? 1.2 : 1) * p.skill

    let wLeft = loserDeaths
    let lLeft = winnerDeaths
    let first = true
    while (wLeft + lLeft > 0) {
      const winnerKills = Math.random() < wLeft / (wLeft + lLeft)
      const killers = (winnerKills ? W : L).filter((p) => (winnerKills ? aliveW : aliveL).has(p.id))
      const victims = (winnerKills ? L : W).filter((p) => (winnerKills ? aliveL : aliveW).has(p.id))
      if (!killers.length || !victims.length) break
      const killer = weighted(killers, killW)
      const victim = weighted(victims, (p) => 2 - p.skill)
      ;(winnerKills ? aliveL : aliveW).delete(victim.id)
      kills[killer.id] = (kills[killer.id] ?? 0) + 1
      add(killer, 'K')
      if (Math.random() < 0.45) add(killer, 'HS')
      if (first) add(killer, 'EK')
      first = false
      add(victim, 'D')
      const mates = killers.filter((p) => p.id !== killer.id)
      if (mates.length && Math.random() < 0.35) add(pick(mates), 'A')
      if (winnerKills) wLeft--
      else lLeft--
    }
    for (const [id, k] of Object.entries(kills)) {
      const p = playerById(id)
      if (k === 3) add(p, 'K3')
      if (k === 4) add(p, 'K4')
      if (k >= 5) add(p, 'ACE')
    }
    if (aliveW.size === 1 && winnerDeaths === 4) add(W.find((p) => aliveW.has(p.id)), 'CL')
    const tTeam = tSideIsA ? tA : tB
    const ctTeam = tSideIsA ? tB : tA
    if (Math.random() < 0.55 && tTeam.length) {
      add(pick(tTeam), 'PL')
      const tWon = (tSideIsA && aWins) || (!tSideIsA && !aWins)
      if (!tWon && Math.random() < 0.6 && ctTeam.length) add(pick(ctTeam), 'DF')
    }
    const wk = W.filter((p) => kills[p.id]).sort((x, y) => (kills[y.id] ?? 0) - (kills[x.id] ?? 0))
    if (wk[0]) add(wk[0], 'MVP')
    add(aWins ? coachA : coachB, 'RW')
    add(aWins ? coachB : coachA, 'RL')

    for (const { p, s } of events) {
      const pts = SCOUTS[s].pts
      w.points[p.id] = round2((w.points[p.id] ?? 0) + pts)
      pulses[p.id] = round2((pulses[p.id] ?? 0) + pts)
    }
    const notable: Scout[] = ['ACE', 'K4', 'CL', 'K3', 'EK']
    for (const { p, s } of events) {
      if (notable.includes(s) && (s !== 'EK' || Math.random() < 0.3)) {
        w.feedSeq++
        feed.push({
          id: w.feedSeq,
          matchId: m.id,
          playerId: p.id,
          scout: s,
          pts: SCOUTS[s].pts,
          text: `${p.nick} ${s === 'ACE' ? 'fez um ACE!' : s === 'K4' ? 'derrubou 4!' : s === 'K3' ? 'fez um triple kill' : s === 'CL' ? 'venceu o clutch 1vX' : 'abriu o round com entry kill'}`,
        })
      }
    }
    const scoreA = m.scoreA + (aWins ? 1 : 0)
    const scoreB = m.scoreB + (aWins ? 0 : 1)
    const done = (scoreA >= 13 && scoreA - scoreB >= 2) || (scoreB >= 13 && scoreB - scoreA >= 2) || scoreA === 16 || scoreB === 16
    return { ...m, scoreA, scoreB, round: roundNo, done }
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

  setSpeed(speed: number) {
    this.world.speed = Math.max(1, Math.min(10, speed))
    this.broadcastWorld()
  }

  /** controles de demonstração: pular o tempo de mercado / encerrar a rodada */
  control(action: 'start' | 'finish' | 'next') {
    if (!DEMO_CONTROLS) throw new GameError('Controles de demonstração desativados.')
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
