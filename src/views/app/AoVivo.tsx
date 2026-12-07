'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import clsx from 'clsx'
import { ArrowRight, Flag, Map as MapIcon, Play } from 'lucide-react'
import { SCOUTS, playerById, teamById, type Scout } from '../../data/game'
import { fmt, signed, useGame, type Match } from '../../store/GameProvider'
import { Button, LiveDot, PlayerAvatar, TeamBadge } from '../../components/ui'
import { PlayerRow } from '../../components/ui/PlayerRow'
import { CountUp } from '../../components/bits'

export default function AoVivo() {
  const { state, dispatch, partial, formation, lineupIds } = useGame()
  const live = state.phase === 'aovivo'
  const [all, setAll] = useState(false)
  // partidas com jogadores do seu time primeiro
  const matches = useMemo(() => {
    const mine = new Set(lineupIds.map((id) => playerById(id)?.teamId).filter(Boolean))
    const has = (m: Match) => Number(mine.has(m.a) || mine.has(m.b))
    return [...state.matches].sort((x, y) => has(y) - has(x))
  }, [state.matches, lineupIds])
  const shown = all ? matches : matches.slice(0, 8)

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 font-display text-3xl font-black tracking-tight md:text-4xl">
            Ao vivo {live && <LiveDot />}
          </h1>
          <p className="mt-1 text-sm text-dim">Rodada {state.rodada} · {state.matches.length} mapas · MR12</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {live && (
            <>
              <div className="flex rounded-xl border border-line bg-panel p-1">
                {[1, 3, 8].map((s) => (
                  <button
                    key={s}
                    onClick={() => dispatch({ type: 'speed', speed: s })}
                    className={clsx('rounded-lg px-3 py-1.5 text-xs font-bold', state.speed === s ? 'bg-brand text-ink' : 'text-dim hover:text-white')}
                  >
                    {s}x
                  </button>
                ))}
              </div>
              <Button variant="ghost" onClick={() => dispatch({ type: 'finish' })}>
                <Flag className="size-4" /> Encerrar rodada
              </Button>
            </>
          )}
          {state.phase === 'aberto' && (
            <Link href="/app/escalacao">
              <Button>
                <Play className="size-4" /> Escalar e iniciar
              </Button>
            </Link>
          )}
          {state.phase === 'encerrado' && <Button onClick={() => dispatch({ type: 'next' })}>Abrir rodada {state.rodada + 1}</Button>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2">
            {shown.map((m) => (
              <MatchCard key={m.id} m={m} />
            ))}
          </div>
          {matches.length > 8 && (
            <button onClick={() => setAll((v) => !v)} className="w-full rounded-2xl border border-line bg-panel py-3 text-sm font-semibold text-muted hover:text-white">
              {all ? 'Mostrar só os destaques' : `Ver todas as ${matches.length} partidas da rodada`}
            </button>
          )}

          <div className="rounded-3xl border border-line bg-panel p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold tracking-widest text-dim">SUA PARCIAL</div>
                <div className={clsx('font-display text-4xl font-black', partial >= 0 ? 'text-up' : 'text-down')}>
                  <CountUp to={partial} decimals={2} duration={0.6} />
                </div>
              </div>
              <Link href="/app/escalacao" className="flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
                <MapIcon className="size-4" /> Ver no mapa <ArrowRight className="size-4" />
              </Link>
            </div>
            <div className="space-y-2">
              {formation.slots.map((s, i) => {
                const p = state.lineup[s.key] ? playerById(state.lineup[s.key]!) : undefined
                return p ? <PlayerRow key={s.key} player={p} index={i} captain={p.id === state.captainId} /> : null
              })}
            </div>
          </div>
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl border border-line bg-panel p-4">
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="font-bold">Lances</span>
              <span className="text-xs text-dim">seus jogadores em destaque</span>
            </div>
            <div data-lenis-prevent className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto">
              {!state.feed.length && <p className="py-10 text-center text-sm text-dim">{live ? 'Aguardando o primeiro round…' : 'Os lances aparecem aqui quando a rodada começar.'}</p>}
              <AnimatePresence initial={false}>
                {state.feed.slice(0, 30).map((f) => {
                  const p = f.playerId ? playerById(f.playerId) : undefined
                  return (
                    <motion.div
                      key={f.id}
                      layout
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      className={clsx('flex items-center gap-3 rounded-2xl border p-2.5', f.mine ? 'border-brand/40 bg-brand/8' : 'border-line bg-panel-2')}
                    >
                      {p && <PlayerAvatar player={p} size={36} ring={f.mine ? '#FF6A13' : 'transparent'} />}
                      <div className="min-w-0 flex-1 text-sm">
                        <div className="truncate font-semibold">{f.text}</div>
                        <div className="text-[11px] text-dim">{SCOUTS[f.scout as Scout]?.label}</div>
                      </div>
                      {f.pts !== undefined && <span className="font-mono text-xs font-bold text-up">{signed(f.pts)}</span>}
                    </motion.div>
                  )
                })}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function MatchCard({ m }: { m: Match }) {
  const A = teamById(m.a)
  const B = teamById(m.b)
  const total = Math.max(24, m.round)
  return (
    <div className={clsx('relative overflow-hidden rounded-3xl border bg-panel p-4', m.round > 0 && !m.done ? 'border-brand/30' : 'border-line')}>
      <div className="mb-3 flex items-center justify-between text-[11px] font-bold tracking-widest text-dim">
        <span>{m.map.toUpperCase()}</span>
        {m.done ? <span className="text-muted">FINAL</span> : m.round > 0 ? <span className="flex items-center gap-1.5 text-brand"><LiveDot /> ROUND {m.round + 1}</span> : <span>EM BREVE</span>}
      </div>
      <div className="flex items-center justify-between">
        <TeamSide team={A} odd={m.oddA} win={m.done && m.scoreA > m.scoreB} />
        <div className="flex items-center gap-2 font-display text-3xl font-black tabular">
          <motion.span key={`a${m.scoreA}`} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className={m.scoreA >= m.scoreB ? 'text-white' : 'text-white/40'}>
            {m.scoreA}
          </motion.span>
          <span className="text-white/20">:</span>
          <motion.span key={`b${m.scoreB}`} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className={m.scoreB >= m.scoreA ? 'text-white' : 'text-white/40'}>
            {m.scoreB}
          </motion.span>
        </div>
        <TeamSide team={B} odd={m.oddB} win={m.done && m.scoreB > m.scoreA} right />
      </div>
      <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/5">
        <motion.div className="h-full rounded-full bg-gradient-to-r from-brand to-brand-2" animate={{ width: `${(m.round / total) * 100}%` }} />
      </div>
    </div>
  )
}

function TeamSide({ team, odd, win, right }: { team: ReturnType<typeof teamById>; odd: number; win: boolean; right?: boolean }) {
  return (
    <div className={clsx('flex w-28 items-center gap-2.5', right && 'flex-row-reverse text-right')}>
      <TeamBadge team={team} size={30} />
      <div className="min-w-0">
        <div className={clsx('truncate text-sm font-extrabold', win && 'text-up')}>{team.tag}</div>
        <div className="font-mono text-[11px] text-dim">odd {fmt(odd)}</div>
      </div>
    </div>
  )
}
