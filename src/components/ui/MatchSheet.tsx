'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import clsx from 'clsx'
import { CalendarClock, Crown, Info, Star, X } from 'lucide-react'
import { CAPTAIN_MULT, PLAYERS, SCOUTS, teamById, type Role, type Scout } from '../../data/game'
import { matchScouts, priceDelta, scoutPoints } from '../../data/rules'
import { fmt, signed, useGame, type Match } from '../../store/GameProvider'
import { Delta, LiveDot, PlayerAvatar, RolePill, TeamBadge } from './index'
import { PlayerSheet } from './PlayerSheet'
import { dateTime } from '../../lib/when'
import { Scoreboard } from './Scoreboard'
import { RealScoreboard } from './RealScoreboard'

const ROLE_ORDER: Role[] = ['IGL', 'AWP', 'ENTRY', 'LURKER', 'SUPORTE', 'COACH']

/** Gaveta com os detalhes de uma partida: mapas, scouts de cada time e stats dos jogadores. */
export function MatchSheet({ match, onClose }: { match: Match | null; onClose: () => void }) {
  const { state, lineupIds } = useGame()
  const [player, setPlayer] = useState<string | null>(null)
  const m = match ? (state.matches.find((x) => x.id === match.id) ?? match) : null

  return (
    <>
      <AnimatePresence>
        {m && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
            <motion.aside
              data-lenis-prevent
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 280, damping: 32 }}
              className="fixed inset-y-0 right-0 z-50 flex w-full max-w-5xl flex-col overflow-y-auto border-l border-line bg-ink-2"
              role="dialog"
              aria-label="Detalhes da partida"
            >
              <Header m={m} onClose={onClose} />
              <div className="space-y-6 p-5">
                <Maps m={m} />
                <section>
                  <h3 className="mb-3 font-display text-sm font-black tracking-widest text-dim uppercase">Scoreboard</h3>
                  {state.test ? <Scoreboard m={m} test onPlayer={setPlayer} /> : <RealScoreboard psId={m.meta?.extId} onPlayer={setPlayer} />}
                </section>
                <h3 className="font-display text-sm font-black tracking-widest text-dim uppercase">Scouts e elencos</h3>
                <div className="grid gap-4 md:grid-cols-2">
                  {(['a', 'b'] as const).map((side) => (
                    <TeamColumn key={side} m={m} side={side} owned={lineupIds} captainId={state.captainId} points={state.points} prices={state.prices} variation={state.variation} onPlayer={setPlayer} />
                  ))}
                </div>
                <p className="flex gap-2 rounded-2xl border border-line bg-panel p-3 text-xs text-muted">
                  <Info className="mt-0.5 size-3.5 shrink-0 text-dim" />
                  A pontuação vem do resultado do time: cada jogador recebe os scouts da própria equipe (rounds, halves, mapas e série). Toque num jogador para ver o histórico e as estatísticas dele.
                </p>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
      <PlayerSheet playerId={player} onClose={() => setPlayer(null)} />
    </>
  )
}

function Header({ m, onClose }: { m: Match; onClose: () => void }) {
  const A = teamById(m.a)
  const B = teamById(m.b)
  const finished = m.status === 'finished'
  return (
    <div className="relative border-b border-line p-5" style={{ background: `linear-gradient(110deg, ${A.color}26, transparent 45%, transparent 55%, ${B.color}26)` }}>
      <button onClick={onClose} className="absolute top-4 right-4 rounded-xl p-2 text-dim hover:bg-white/5 hover:text-white" aria-label="Fechar">
        <X className="size-5" />
      </button>
      <div className="mb-4 flex items-center gap-2 text-[11px] font-bold tracking-widest text-dim uppercase">
        {m.status === 'live' && <LiveDot />}
        {[m.meta?.league, m.meta?.tournament, `MD${m.bestOf}`].filter(Boolean).join(' · ')}
        <span className="ml-1 text-white/60">{finished ? '· FINAL' : m.status === 'live' ? '· AO VIVO' : m.status === 'void' ? '· SEM RESULTADO' : '· EM BREVE'}</span>
      </div>
      <div className="-mt-2 mb-4 flex items-center gap-1.5 text-xs font-semibold text-white/80">
        <CalendarClock className="size-3.5 text-dim" /> {dateTime(m.beginAt)}
      </div>
      <div className="flex items-center justify-between gap-3 pr-8">
        {[A, B].map((t, i) => {
          const won = finished && (i === 0 ? m.mapsA > m.mapsB : m.mapsB > m.mapsA)
          const side = (
            <div key={t.id} className={clsx('flex min-w-0 flex-1 items-center gap-3', i === 1 && 'flex-row-reverse text-right')}>
              <TeamBadge team={t} size={48} />
              <div className="min-w-0">
                <div className={clsx('truncate font-display text-lg font-black', won && 'text-up')}>{t.name}</div>
                <div className={clsx('flex items-center gap-1 text-xs text-dim', i === 1 && 'justify-end')}>
                  {won && <Crown className="size-3 text-up" />} odd {fmt(i === 0 ? m.oddA : m.oddB)}
                </div>
              </div>
            </div>
          )
          return i === 0 ? (
            <div key="a" className="contents">
              {side}
              <div className="shrink-0 text-center">
                <div className="font-display text-3xl font-black tabular">
                  {m.mapsA} : {m.mapsB}
                </div>
                {m.status === 'live' && (m.scoreA || m.scoreB) ? (
                  <div className="font-mono text-xs text-brand">
                    {m.map} {m.scoreA}–{m.scoreB}
                  </div>
                ) : (
                  <div className="font-mono text-[10px] text-dim">SÉRIE</div>
                )}
              </div>
            </div>
          ) : (
            side
          )
        })}
      </div>
    </div>
  )
}

function Maps({ m }: { m: Match }) {
  const maps = m.maps.filter((x) => x.status !== 'skipped')
  if (!maps.length) return <p className="rounded-2xl border border-dashed border-line p-4 text-center text-sm text-dim">Os mapas aparecem quando a partida começar.</p>
  return (
    <div className="grid gap-1.5">
      {maps.map((x, i) => (
        <div key={i} className={clsx('grid grid-cols-[1fr_auto_1fr] items-center rounded-xl px-3 py-2 text-sm', x.status === 'live' ? 'bg-brand/10' : 'bg-panel')}>
          <span className="flex items-center gap-1.5 font-semibold">
            {x.status === 'live' && <LiveDot />} {x.name}
          </span>
          <span className="font-mono text-xs text-dim">{x.partial ? '' : x.halves.map((h) => `${h[0]}-${h[1]}`).join(' · ')}</span>
          <span className="text-right font-mono font-bold tabular">
            {x.status === 'upcoming' ? (
              '—'
            ) : (
              <>
                <span className={x.a > x.b ? 'text-up' : 'text-white/50'}>{x.a}</span>
                <span className="text-white/30"> : </span>
                <span className={x.b > x.a ? 'text-up' : 'text-white/50'}>{x.b}</span>
              </>
            )}
          </span>
        </div>
      ))}
    </div>
  )
}

function TeamColumn({
  m,
  side,
  owned,
  captainId,
  points,
  prices,
  variation,
  onPlayer,
}: {
  m: Match
  side: 'a' | 'b'
  owned: string[]
  captainId: string | null
  points: Record<string, number>
  prices: Record<string, number>
  variation: Record<string, number>
  onPlayer: (id: string) => void
}) {
  const team = teamById(m[side])
  const scouts = matchScouts(m, side)
  const total = scoutPoints(scouts)
  const roster = PLAYERS.filter((p) => p.teamId === team.id).sort((x, y) => ROLE_ORDER.indexOf(x.role) - ROLE_ORDER.indexOf(y.role))
  const entries = Object.entries(scouts) as [Scout, number][]

  return (
    <section className="rounded-3xl border border-line bg-panel p-4">
      <div className="mb-3 flex items-center gap-2">
        <TeamBadge team={team} size={24} />
        <span className="flex-1 truncate font-bold">{team.name}</span>
        <span className={clsx('font-display text-lg font-black tabular', total > 0 ? 'text-up' : total < 0 ? 'text-down' : 'text-white/60')}>{signed(total)}</span>
      </div>

      {/* scouts do time */}
      <div className="mb-4 grid grid-cols-2 gap-1.5">
        {entries.length ? (
          entries.map(([s, n]) => (
            <div key={s} className="flex items-center justify-between rounded-lg bg-panel-2 px-2.5 py-1.5 text-xs" title={SCOUTS[s].desc}>
              <span className="truncate text-muted">
                {SCOUTS[s].label} <span className="text-dim">×{n}</span>
              </span>
              <span className={clsx('font-mono font-bold', SCOUTS[s].pts * n >= 0 ? 'text-up' : 'text-down')}>{signed(SCOUTS[s].pts * n)}</span>
            </div>
          ))
        ) : (
          <div className="col-span-2 rounded-lg bg-panel-2 px-2.5 py-2 text-center text-xs text-dim">Sem scouts ainda</div>
        )}
      </div>

      {/* jogadores */}
      <div className="space-y-1.5">
        {roster.map((p) => {
          const mine = owned.includes(p.id)
          const cap = p.id === captainId
          const pts = points[p.id]
          return (
            <button
              key={p.id}
              onClick={() => onPlayer(p.id)}
              className={clsx('flex w-full items-center gap-2.5 rounded-xl border p-2 text-left transition hover:bg-white/5', mine ? 'border-brand/40 bg-brand/5' : 'border-transparent')}
            >
              <PlayerAvatar player={p} size={34} ring={mine ? '#FF6A13' : 'transparent'} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-extrabold uppercase">{p.nick}</span>
                  {cap && <Star className="size-3 shrink-0 fill-brand text-brand" />}
                  <RolePill player={p} />
                </div>
                <div className="truncate text-[11px] text-dim">
                  méd {fmt(p.avg)} · CL$ {fmt(prices[p.id] ?? p.price)}
                </div>
              </div>
              <div className="text-right">
                <div className={clsx('font-mono text-sm font-bold tabular', pts === undefined ? 'text-dim' : pts > 0 ? 'text-up' : pts < 0 ? 'text-down' : 'text-white/60')}>
                  {pts === undefined ? '—' : fmt(pts)}
                </div>
                {mine && pts !== undefined && <div className="text-[10px] text-brand">{cap ? `capitão ${fmt(pts * CAPTAIN_MULT)}` : 'seu time'}</div>}
                {/* valorização: prevista durante a partida, aplicada quando ela termina */}
                <div className="flex items-center justify-end gap-1 text-[10px]" title={m.done ? 'Valorização aplicada' : 'Valorização prevista pelo desempenho até agora'}>
                  {!m.done && pts !== undefined && <span className="text-dim">prev.</span>}
                  <Delta value={m.done ? variation[p.id] : pts !== undefined ? priceDelta(p, pts) : undefined} money className="text-[10px]" />
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
