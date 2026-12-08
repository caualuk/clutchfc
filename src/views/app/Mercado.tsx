'use client'

import { useEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import { motion } from 'motion/react'
import { ArrowDownUp, LayoutGrid, Search } from 'lucide-react'
import { matchesQuery, PLAYERS, playerById, ROLE_LABEL, TEAMS, teamById, type Role } from '../../data/game'
import { fmt, minToValorize, useGame } from '../../store/GameProvider'
import { Button, Delta, PlayerAvatar, PointPop, RolePill, ROLE_ICON } from '../../components/ui'
import { PlayerSheet } from '../../components/ui/PlayerSheet'

const ROLES: (Role | 'ALL')[] = ['ALL', 'IGL', 'AWP', 'ENTRY', 'LURKER', 'SUPORTE', 'COACH']
const PAGE = 40
const SORTS = { preco: 'Preço', media: 'Média', odd: 'Odd', var: 'Variação', pts: 'Pontos' } as const

export default function Mercado() {
  const { state, dispatch, formation, lineupIds } = useGame()
  const [role, setRole] = useState<Role | 'ALL'>('ALL')
  const [team, setTeam] = useState('all')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<keyof typeof SORTS>('preco')
  const [detail, setDetail] = useState<string | null>(null)
  const [limit, setLimit] = useState(PAGE)
  // quem não tem jogo real na rodada não pontua: por padrão o mercado mostra só quem joga
  const [onlyPlaying, setOnlyPlaying] = useState(true)
  const open = state.phase === 'aberto'

  const oddOf = useMemo(() => {
    const m: Record<string, number> = {}
    for (const mt of state.matches) {
      m[mt.a] = mt.oddA
      m[mt.b] = mt.oddB
    }
    return m
  }, [state.matches])

  const list = useMemo(() => {
    const val = (id: string) => {
      const p = playerById(id)!
      if (sort === 'preco') return state.prices[id]
      if (sort === 'media') return p.avg
      if (sort === 'odd') return -(oddOf[p.teamId] ?? 99)
      if (sort === 'var') return state.variation[id] ?? 0
      return state.points[id] ?? 0
    }
    const playing = (teamId: string) => !onlyPlaying || !state.matches.length || oddOf[teamId] !== undefined
    return PLAYERS.filter((p) => (role === 'ALL' || p.role === role) && (team === 'all' || p.teamId === team) && playing(p.teamId) && matchesQuery(p, q)).sort(
      (a, b) => val(b.id) - val(a.id),
    )
  }, [role, team, q, sort, state.prices, state.variation, state.points, state.matches.length, oddOf, onlyPlaying])

  // volta para a primeira página quando o filtro muda
  useEffect(() => setLimit(PAGE), [role, team, q, sort, onlyPlaying])
  const teamsByName = useMemo(() => [...TEAMS].sort((a, b) => a.name.localeCompare(b.name)), [])

  const actionFor = (pid: string, r: Role) => {
    if (lineupIds.includes(pid)) return { label: 'Vender', kind: 'sell' as const, slot: Object.keys(state.lineup).find((k) => state.lineup[k] === pid)! }
    const slots = formation.slots.filter((s) => s.role === r)
    if (!slots.length) return null
    const empty = slots.find((s) => !state.lineup[s.key])
    return { label: empty ? 'Comprar' : 'Trocar', kind: 'buy' as const, slot: (empty ?? slots[0]).key }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-black tracking-tight md:text-4xl">Mercado</h1>
          <p className="mt-1 text-sm text-dim">
            {open ? 'Mercado aberto' : 'Mercado fechado'} · saldo <span className="tabular font-bold text-white">CL$ {fmt(state.cash)}</span>
          </p>
        </div>
        <label className="flex h-11 w-full items-center gap-2 rounded-xl border border-line bg-panel px-3 focus-within:border-brand sm:w-72">
          <Search className="size-4 text-dim" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar jogador, nome ou time" className="w-full bg-transparent text-sm outline-none placeholder:text-dim" />
        </label>
      </div>

      <div className="scrollbar-none mb-3 flex gap-2 overflow-x-auto">
        {ROLES.map((r) => (
          <button key={r} onClick={() => setRole(r)} className={clsx('relative shrink-0 rounded-full px-4 py-2 text-sm font-bold transition', role === r ? 'text-ink' : 'bg-panel-2 text-muted hover:text-white')}>
            {role === r && <motion.span layoutId="role-chip" className="absolute inset-0 rounded-full bg-brand" />}
            <span className="relative flex items-center gap-1.5">
              {(() => {
                const I = r === 'ALL' ? LayoutGrid : ROLE_ICON[r]
                return <I className="size-4" />
              })()}
              {r === 'ALL' ? 'Todos' : ROLE_LABEL[r]}
            </span>
          </button>
        ))}
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setOnlyPlaying((v) => !v)}
          className={clsx('h-9 rounded-lg border px-3 text-sm font-semibold', onlyPlaying ? 'border-brand bg-brand/15 text-brand' : 'border-line bg-panel text-muted')}
          title="Só jogadores de times com partida real nesta rodada pontuam"
        >
          {onlyPlaying ? 'Jogam na rodada' : 'Todos os jogadores'}
        </button>
        <select value={team} onChange={(e) => setTeam(e.target.value)} className="h-9 rounded-lg border border-line bg-panel px-2 text-sm outline-none">
          <option value="all">Todos os times</option>
          {teamsByName.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1 rounded-lg border border-line bg-panel p-1 text-xs">
          <ArrowDownUp className="mx-1 size-3.5 text-dim" />
          {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((k) => (
            <button key={k} onClick={() => setSort(k)} className={clsx('rounded-md px-2 py-1 font-semibold', sort === k ? 'bg-white/10 text-white' : 'text-dim hover:text-white')}>
              {SORTS[k]}
            </button>
          ))}
        </div>
      </div>

      <p className="mb-3 text-xs text-dim">
        {list.length} jogadores · {TEAMS.length} times
      </p>

      {/* cabeçalho desktop */}
      <div className="hidden grid-cols-[1fr_70px_70px_70px_80px_110px_120px] gap-3 px-4 pb-2 text-[11px] font-bold tracking-widest text-dim md:grid">
        <span>JOGADOR</span>
        <span className="text-right">ODD</span>
        <span className="text-right">MÉDIA</span>
        <span className="text-right">MÍN.</span>
        <span className="text-right">PTS</span>
        <span className="text-right">PREÇO</span>
        <span />
      </div>
      <div className="space-y-2">
        {list.slice(0, limit).map((p, i) => {
          const a = actionFor(p.id, p.role)
          const t = teamById(p.teamId)
          const pts = state.points[p.id]
          const owned = lineupIds.includes(p.id)
          const prevId = a?.kind === 'buy' ? state.lineup[a.slot] : null
          const afford = state.cash + (prevId ? state.prices[prevId] : 0) >= state.prices[p.id]
          return (
            <motion.div
              layout
              key={p.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 15) * 0.02 }}
              className={clsx(
                'grid grid-cols-[1fr_auto] items-center gap-3 rounded-2xl border bg-panel p-3 md:grid-cols-[1fr_70px_70px_70px_80px_110px_120px] md:px-4',
                owned ? 'border-brand/40' : 'border-line',
              )}
            >
              <button type="button" onClick={() => setDetail(p.id)} className="flex min-w-0 items-center gap-3 text-left" title="Ver desempenho">
                <div className="relative">
                  <PlayerAvatar player={p} size={46} ring="transparent" />
                  <PointPop pulse={state.pulses[p.id]} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-extrabold uppercase">{p.nick}</span>
                    <RolePill player={p} />
                  </div>
                  <div className="truncate text-xs text-dim">
                    {t.name} · <span className="md:hidden">{oddOf[p.teamId] !== undefined ? `odd ${fmt(oddOf[p.teamId])}` : 'sem jogo'} · méd {fmt(p.avg)}</span>
                    <span className="hidden md:inline">{p.name}</span>
                  </div>
                </div>
              </button>
              <span className="tabular hidden text-right font-mono text-sm font-bold text-brand md:block">{oddOf[p.teamId] !== undefined ? fmt(oddOf[p.teamId]) : '—'}</span>
              <span className="tabular hidden text-right text-sm md:block">{fmt(p.avg)}</span>
              <span className="tabular hidden text-right text-sm text-dim md:block">{fmt(minToValorize(p))}</span>
              <span className={clsx('tabular hidden text-right text-sm font-bold md:block', pts === undefined ? 'text-dim' : pts >= 0 ? 'text-up' : 'text-down')}>
                {pts === undefined ? '—' : fmt(pts)}
              </span>
              <div className="hidden text-right md:block">
                <div className="tabular text-sm font-bold">CL$ {fmt(state.prices[p.id])}</div>
                <Delta value={state.variation[p.id]} money className="text-[11px]" />
              </div>
              <div className="flex justify-end">
                {a && (
                  <Button
                    variant={a.kind === 'sell' ? 'outline' : 'primary'}
                    disabled={!open || (a.kind === 'buy' && !afford)}
                    className={clsx('w-[110px] px-3 py-2 text-xs', a.kind === 'sell' && 'border-down/40 text-down hover:bg-down/10')}
                    onClick={() => (a.kind === 'sell' ? dispatch({ type: 'sell', slot: a.slot }) : dispatch({ type: 'buy', slot: a.slot, playerId: p.id }))}
                  >
                    {a.kind === 'sell' ? 'Vender' : `${a.label} ${fmt(state.prices[p.id])}`}
                  </Button>
                )}
              </div>
            </motion.div>
          )
        })}
      </div>
      {list.length > limit && (
        <div className="mt-4 flex justify-center">
          <Button variant="outline" onClick={() => setLimit((l) => l + PAGE)}>
            Mostrar mais ({list.length - limit} restantes)
          </Button>
        </div>
      )}
      {!list.length && <p className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-dim">Nenhum jogador encontrado.</p>}
      <PlayerSheet playerId={detail} onClose={() => setDetail(null)} />
    </div>
  )
}
