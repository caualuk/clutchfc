'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { FORMATIONS, playerById, setCatalog, type Catalog } from '@/data/game'
import { lineupScore, round2 } from '@/data/rules'
import type { FeedItem, PublicUser, TeamState, TickPayload, WorldPublic } from '@/data/types'
import { useCatalog } from './CatalogProvider'

export { fmt, signed, lineupScore, minToValorize } from '@/data/rules'
export type { Match, Phase } from '@/data/types'

type Action =
  | { type: 'formation'; id: string }
  | { type: 'buy'; slot: string; playerId: string }
  | { type: 'sell'; slot: string }
  | { type: 'captain'; playerId: string }
  | { type: 'autofill' }
  | { type: 'start' }
  | { type: 'finish' }
  | { type: 'next' }
  | { type: 'test-open' }
  | { type: 'test-sim' }
  | { type: 'logout' }

export interface ClientState extends TeamState, Omit<WorldPublic, 'feed'> {
  user: PublicUser
  pulses: Record<string, { delta: number; n: number }>
  feed: (FeedItem & { mine: boolean })[]
  online: boolean
}

interface Ctx {
  state: ClientState
  dispatch: (a: Action) => Promise<void>
  lineupIds: string[]
  partial: number
  patrimonio: number
  formation: (typeof FORMATIONS)[number]
  pending: boolean
  error: string | null
  clearError: () => void
}

const GameCtx = createContext<Ctx | null>(null)

async function post<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error ?? 'Falha na requisição')
  return data as T
}

export function GameProvider({ initial, children }: { initial: { user: PublicUser; team: TeamState; world: WorldPublic }; children: ReactNode }) {
  const { bump } = useCatalog()
  const [user, setUser] = useState(initial.user)
  // dados da conta mudaram (router.refresh em Conta): acompanha o que o servidor mandou
  useEffect(() => setUser(initial.user), [initial.user.id, initial.user.name, initial.user.club, initial.user.email, initial.user.guest]) // eslint-disable-line react-hooks/exhaustive-deps
  const [team, setTeam] = useState<TeamState>(initial.team)
  const [world, setWorld] = useState<WorldPublic>(initial.world)
  const [pulses, setPulses] = useState<Record<string, { delta: number; n: number }>>({})
  const [online, setOnline] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const catalogAt = useRef(initial.world.catalogFetchedAt)
  const phaseRef = useRef(initial.world.phase)

  const refreshTeam = useCallback(async () => {
    const r = await fetch('/api/me', { cache: 'no-store' })
    if (r.status === 401) return void (window.location.href = '/login')
    if (r.ok) setTeam((await r.json()).team)
  }, [])

  // tempo real via Server-Sent Events
  useEffect(() => {
    const es = new EventSource('/api/stream')
    es.onopen = () => setOnline(true)
    es.onerror = () => setOnline(false)
    es.addEventListener('world', async (ev) => {
      const w = JSON.parse((ev as MessageEvent).data) as WorldPublic
      if (w.catalogFetchedAt !== catalogAt.current) {
        catalogAt.current = w.catalogFetchedAt
        const c = (await fetch('/api/catalog').then((r) => r.json())) as Catalog
        setCatalog(c)
        bump()
      }
      if (w.phase !== phaseRef.current) {
        phaseRef.current = w.phase
        setPulses({})
        void refreshTeam()
      }
      setWorld(w)
    })
    es.addEventListener('tick', (ev) => {
      const t = JSON.parse((ev as MessageEvent).data) as TickPayload
      setWorld((w) => ({ ...w, tickNo: t.tickNo, matches: t.matches, points: t.points, feed: [...t.feed.slice().reverse(), ...w.feed].slice(0, 60) }))
      setPulses(Object.fromEntries(Object.entries(t.pulses).map(([id, delta]) => [id, { delta, n: t.tickNo }])))
    })
    return () => es.close()
  }, [bump, refreshTeam])

  const dispatch = useCallback(async (a: Action) => {
    setPending(true)
    try {
      switch (a.type) {
        case 'formation':
        case 'buy':
        case 'sell':
        case 'captain':
        case 'autofill': {
          const r = await post<{ team: TeamState }>('/api/team', a)
          setTeam(r.team)
          break
        }
        case 'start':
        case 'finish':
        case 'next':
        case 'test-open':
        case 'test-sim':
          setWorld(await post<WorldPublic>('/api/round', { action: a.type }))
          break
        case 'logout':
          await post('/api/auth/logout')
          window.location.href = '/'
          break
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setPending(false)
    }
  }, [])

  const value = useMemo<Ctx>(() => {
    const lineupIds = Object.values(team.lineup).filter(Boolean) as string[]
    const mine = new Set(lineupIds)
    // lances são do time inteiro: destaca as partidas dos times que você escalou
    const myTeams = new Set(lineupIds.map((id) => playerById(id)?.teamId).filter(Boolean))
    const myMatches = new Set(world.matches.filter((m) => myTeams.has(m.a) || myTeams.has(m.b)).map((m) => m.id))
    const state: ClientState = {
      ...world,
      ...team,
      user,
      pulses,
      online,
      feed: world.feed.map((f) => ({ ...f, mine: (!!f.playerId && mine.has(f.playerId)) || myMatches.has(f.matchId) })),
    }
    return {
      state,
      dispatch,
      lineupIds,
      partial: world.phase === 'aberto' ? 0 : lineupScore(lineupIds, team.captainId, world.points),
      patrimonio: round2(team.cash + lineupIds.reduce((s, id) => s + (world.prices[id] ?? 0), 0)),
      formation: FORMATIONS.find((f) => f.id === team.formationId) ?? FORMATIONS[0],
      pending,
      error,
      clearError: () => setError(null),
    }
  }, [team, world, user, pulses, online, dispatch, pending, error])

  return <GameCtx.Provider value={value}>{children}</GameCtx.Provider>
}

export function useGame() {
  const c = useContext(GameCtx)
  if (!c) throw new Error('useGame fora do GameProvider')
  return c
}
