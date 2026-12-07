'use client'

import { lazy, Suspense, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import clsx from 'clsx'
import { Box, ChevronDown, Crown, Lock, Play, Sparkles, Wand2 } from 'lucide-react'
import { FORMATIONS, playerById } from '../../data/game'
import { fmt, useGame } from '../../store/GameProvider'
import { Button, LiveDot } from '../../components/ui'
import { TacticalMap } from '../../components/ui/TacticalMap'
import { PlayerPicker } from '../../components/ui/PlayerPicker'
import { PlayerRow } from '../../components/ui/PlayerRow'

const Map3D = lazy(() => import('../../three/Map3D'))

export default function Escalacao() {
  const { state, dispatch, formation, lineupIds } = useGame()
  const [slot, setSlot] = useState<string | null>(null)
  const [view, setView] = useState<'2d' | '3d'>('3d')
  const [fOpen, setFOpen] = useState(false)
  const [tab, setTab] = useState<'mapa' | 'lista'>('mapa')
  const open = state.phase === 'aberto'
  const complete = formation.slots.every((s) => state.lineup[s.key])
  const slotRole = slot ? formation.slots.find((s) => s.key === slot)?.role : undefined

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-black tracking-tight md:text-4xl">Escalação</h1>
          <p className="mt-1 text-sm text-dim">
            Rodada {state.rodada} · saldo <span className="tabular font-bold text-white">CL$ {fmt(state.cash)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* formação */}
          <div className="relative">
            <button
              disabled={!open}
              onClick={() => setFOpen((o) => !o)}
              className="flex items-center gap-2 rounded-xl border border-line bg-panel px-4 py-2.5 text-sm font-bold text-brand transition hover:border-white/20 disabled:opacity-50"
            >
              {formation.name} <ChevronDown className={clsx('size-4 transition', fOpen && 'rotate-180')} />
            </button>
            <AnimatePresence>
              {fOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.97 }}
                  className="absolute top-full left-0 z-20 mt-2 w-72 rounded-2xl border border-line bg-panel-2 p-1.5 shadow-2xl"
                >
                  {FORMATIONS.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => {
                        dispatch({ type: 'formation', id: f.id })
                        setFOpen(false)
                      }}
                      className={clsx('w-full rounded-xl px-3 py-2.5 text-left transition hover:bg-white/5', f.id === formation.id && 'bg-brand/10')}
                    >
                      <div className="text-sm font-bold">{f.name}</div>
                      <div className="text-xs text-dim">{f.desc}</div>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <Button variant="ghost" disabled={!open || complete} onClick={() => dispatch({ type: 'autofill' })}>
            <Wand2 className="size-4" /> Completar
          </Button>
          {open ? (
            <Button disabled={!complete || !state.captainId} onClick={() => dispatch({ type: 'start' })}>
              <Play className="size-4" /> Confirmar e iniciar rodada
            </Button>
          ) : state.phase === 'aovivo' ? (
            <Link href="/app/ao-vivo">
              <Button>
                <LiveDot className="bg-ink" /> Ver ao vivo
              </Button>
            </Link>
          ) : (
            <Button onClick={() => dispatch({ type: 'next' })}>Abrir rodada {state.rodada + 1}</Button>
          )}
        </div>
      </div>

      {!open && (
        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-brand/30 bg-brand/8 p-4 text-sm">
          <Lock className="size-4 text-brand" />
          {state.phase === 'aovivo' ? 'Mercado fechado: a rodada está rolando. Sua escalação está travada.' : 'Rodada encerrada. Confira as valorizações e abra a próxima rodada.'}
        </div>
      )}
      {open && complete && !state.captainId && (
        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-line bg-panel p-4 text-sm text-muted">
          <Crown className="size-4 text-brand" /> Toque em um jogador na lista e escolha seu <b className="text-white">capitão</b> (pontua 1,5x).
        </div>
      )}

      {/* tabs mobile */}
      <div className="mb-4 grid grid-cols-2 rounded-xl bg-panel p-1 lg:hidden">
        {(['mapa', 'lista'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={clsx('relative rounded-lg py-2 text-sm font-bold capitalize', tab === t ? 'text-ink' : 'text-dim')}>
            {tab === t && <motion.span layoutId="esc-tab" className="absolute inset-0 rounded-lg bg-brand" />}
            <span className="relative">{t}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        <div className={clsx('mx-auto w-full max-w-[420px]', tab !== 'mapa' && 'hidden lg:block')}>
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs text-dim">{view === '3d' ? 'Arraste para girar · role para zoom' : 'Toque em um slot para escalar'}</span>
            <div className="flex rounded-xl bg-panel p-1 text-xs font-bold">
              {(['2d', '3d'] as const).map((v) => (
                <button key={v} onClick={() => setView(v)} className={clsx('relative rounded-lg px-3 py-1.5 uppercase', view === v ? 'text-ink' : 'text-dim hover:text-white')}>
                  {view === v && <motion.span layoutId="view-tab" className="absolute inset-0 rounded-lg bg-brand" />}
                  <span className="relative flex items-center gap-1">
                    {v === '3d' && <Box className="size-3.5" />}
                    {v}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={view} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.25 }}>
              {view === '2d' ? (
                <TacticalMap
                  formation={formation}
                  lineup={state.lineup}
                  captainId={state.captainId}
                  points={state.points}
                  pulses={state.pulses}
                  live={state.phase !== 'aberto'}
                  clubTag={state.user?.club ?? 'CFC'}
                  onSlot={(k) => open && setSlot(k)}
                />
              ) : (
                <Suspense fallback={<div className="aspect-[400/560] animate-pulse rounded-[28px] bg-panel" />}>
                  <Map3D
                    formation={formation}
                    lineup={state.lineup}
                    captainId={state.captainId}
                    points={state.points}
                    pulses={state.pulses}
                    live={state.phase !== 'aberto'}
                    onSlot={(k) => open && setSlot(k)}
                  />
                </Suspense>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className={clsx('space-y-2.5', tab !== 'lista' && 'hidden lg:block')}>
          <div className="mb-3 flex items-center justify-between rounded-2xl border border-line bg-panel p-4">
            <div>
              <div className="text-sm font-bold">Valorizou ou desvalorizou?</div>
              <div className="text-xs text-dim">Cada jogador tem uma pontuação mínima para valorizar na rodada.</div>
            </div>
            <Sparkles className="size-5 text-brand" />
          </div>
          {formation.slots.map((s, i) => {
            const pid = state.lineup[s.key]
            const p = pid ? playerById(pid) : undefined
            if (!p)
              return (
                <button
                  key={s.key}
                  disabled={!open}
                  onClick={() => setSlot(s.key)}
                  className="flex w-full items-center gap-3.5 rounded-2xl border border-dashed border-white/15 p-3 text-left text-sm text-dim transition hover:border-brand hover:text-brand"
                >
                  <span className="grid size-12 place-items-center rounded-full bg-white/5 font-mono text-xs font-bold">{s.role === 'COACH' ? 'TEC' : s.role.slice(0, 3)}</span>
                  Escalar {s.role === 'COACH' ? 'coach' : s.role.toLowerCase()}
                </button>
              )
            return (
              <div key={s.key} className="group relative">
                <PlayerRow player={p} index={i} captain={p.id === state.captainId} onClick={() => open && setSlot(s.key)} />
                {open && p.role !== 'COACH' && (
                  <button
                    onClick={() => dispatch({ type: 'captain', playerId: p.id })}
                    title="Tornar capitão"
                    className={clsx(
                      'absolute top-1/2 right-28 -translate-y-1/2 rounded-lg p-2 transition',
                      p.id === state.captainId ? 'text-brand' : 'text-white/25 hover:bg-white/5 hover:text-brand',
                    )}
                  >
                    <Crown className="size-4" />
                  </button>
                )}
              </div>
            )
          })}
          <p className="pt-2 text-center text-xs text-dim">
            {lineupIds.length}/{formation.slots.length} escalados · capitão pontua 1,5x
          </p>
        </div>
      </div>

      <PlayerPicker slot={slot} role={slotRole} onClose={() => setSlot(null)} />
    </div>
  )
}
