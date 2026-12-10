'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import clsx from 'clsx'
import { ArrowRight, CalendarClock, Flag, Map as MapIcon, Play } from 'lucide-react'
import { playerById, teamById } from '../../data/game'
import { fmt, signed, useGame, type Match } from '../../store/GameProvider'
import { Button, LiveDot, PlayerAvatar, TeamBadge } from '../../components/ui'
import { PlayerRow } from '../../components/ui/PlayerRow'
import { MatchSheet } from '../../components/ui/MatchSheet'
import { CountUp } from '../../components/bits'
import { dateTime, relativeTo } from '../../lib/when'

export default function AoVivo() {
  const { state, dispatch, partial, formation, lineupIds } = useGame()
  const live = state.phase === 'aovivo'
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState<Match | null>(null)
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
          <p className="mt-1 text-sm text-dim">
            Rodada {state.rodada} · {state.matches.length} partidas reais · placar da PandaScore, atualizado a cada minuto
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {live && (
            <>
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

      {!state.matches.length && (
        <div className="mb-6 rounded-3xl border border-line bg-panel p-6 text-sm text-muted">
          <b className="text-white">Aguardando partidas reais.</b> Nenhum jogo marcado entre os times do catálogo nas próximas horas. A rodada abre sozinha
          assim que a PandaScore publicar os próximos confrontos — verificamos a cada 10 minutos.
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2">
            {shown.map((m) => (
              <MatchCard key={m.id} m={m} onOpen={() => setOpen(m)} />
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
              {!state.feed.length && (
                <p className="py-10 text-center text-sm text-dim">
                  {live ? 'Aguardando o placar real das partidas…' : 'Os resultados reais aparecem aqui quando os jogos começarem.'}
                </p>
              )}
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
                        <div className="text-[11px] text-dim">{f.mine ? 'seu time' : 'resultado real'}</div>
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
      <MatchSheet match={open} onClose={() => setOpen(null)} />
    </div>
  )
}


function MatchCard({ m, onOpen }: { m: Match; onOpen: () => void }) {
  const A = teamById(m.a)
  const B = teamById(m.b)
  const live = m.status === 'live'
  const total = Math.max(24, m.round)
  const finished = m.status === 'finished'
  // placar de rounds só aparece quando a fonte informa rounds de algum mapa
  const roundsKnown = m.maps.some((x) => !x.partial) || m.scoreA + m.scoreB > 0
  // partida em andamento sem leitura nova há mais de 5 min: avisa que o dado pode estar atrasado
  const stale = live && !!m.syncedAt && Date.now() - m.syncedAt > 5 * 60_000
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen())}
      title="Ver stats dos jogadores"
      className={clsx('relative cursor-pointer overflow-hidden rounded-3xl border bg-panel p-4 transition hover:border-white/25 hover:bg-white/[0.03]', live ? 'border-brand/30' : 'border-line')}
    >
      <div className="mb-3 flex items-center justify-between gap-3 text-[11px] font-bold tracking-widest text-dim">
        <span className="truncate uppercase">
          {[m.meta?.tournament, `MD${m.bestOf}`].filter(Boolean).join(' · ')}
        </span>
        {finished ? (
          <span className="text-muted">FINAL</span>
        ) : m.status === 'void' ? (
          <span className="text-down">SEM RESULTADO</span>
        ) : live ? (
          <span className="flex shrink-0 items-center gap-1.5 text-brand">
            <LiveDot /> {m.map ? (m.round > 0 ? `${m.map.toUpperCase()} · ROUND ${m.round + 1}` : m.map.toUpperCase()) : 'AO VIVO'}
          </span>
        ) : (
          <span className="shrink-0 text-white/80">{relativeTo(m.beginAt)?.toUpperCase() ?? 'EM BREVE'}</span>
        )}
      </div>
      <div className="-mt-1.5 mb-3 flex items-center gap-1.5 text-xs text-muted">
        <CalendarClock className="size-3.5 text-dim" />
        <span className="font-semibold text-white/80">{dateTime(m.beginAt)}</span>
        {m.meta?.league && <span className="truncate text-dim">· {m.meta.league}</span>}
      </div>
      <div className="flex items-center justify-between">
        <TeamSide team={A} odd={m.oddA} win={finished && m.mapsA > m.mapsB} />
        <div className="text-center">
          <div className="font-mono text-[10px] font-bold tracking-widest text-dim">SÉRIE</div>
          <div className="font-display text-xl font-black tabular">
            {m.mapsA} : {m.mapsB}
          </div>
        </div>
        {roundsKnown && (
        <div className="flex items-center gap-2 font-display text-3xl font-black tabular">
          <motion.span key={`a${m.scoreA}`} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className={m.scoreA >= m.scoreB ? 'text-white' : 'text-white/40'}>
            {m.scoreA}
          </motion.span>
          <span className="text-white/20">:</span>
          <motion.span key={`b${m.scoreB}`} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className={m.scoreB >= m.scoreA ? 'text-white' : 'text-white/40'}>
            {m.scoreB}
          </motion.span>
        </div>
        )}
        <TeamSide team={B} odd={m.oddB} win={finished && m.mapsB > m.mapsA} right />
      </div>
      {live && roundsKnown && (
        <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/5">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-brand to-brand-2" animate={{ width: `${(m.round / total) * 100}%` }} />
        </div>
      )}
      {m.maps.some((x) => x.status !== 'skipped') && (
        <div className="mt-3 grid gap-1.5">
          {m.maps
            .filter((x) => x.status !== 'skipped')
            .map((x, i) => (
              <div key={i} className={clsx('flex items-center justify-between rounded-xl px-3 py-1.5 text-xs', x.status === 'live' ? 'bg-brand/10' : 'bg-panel-2')}>
                <span className="flex items-center gap-1.5 font-semibold">
                  {x.status === 'live' && <LiveDot />} {x.name}
                </span>
                <span className="font-mono text-dim">
                  {x.disputed ? (
                    <span className="text-amber-400">fontes divergem · não pontua</span>
                  ) : x.partial ? (
                    <span>{x.status === 'finished' ? 'placar de rounds não informado' : x.status === 'live' ? 'em andamento' : 'a jogar'}</span>
                  ) : (
                    x.halves.map((h) => `${h[0]}-${h[1]}`).join(' · ')
                  )}
                </span>
                <span className="font-mono font-bold tabular">
                  {x.status === 'upcoming' || (x.partial && !x.winner) ? '—' : x.partial && x.winner && x.a + x.b === 0 ? (
                    <span className="text-up">{x.winner === 'a' ? A.tag : B.tag} venceu</span>
                  ) : (
                    <>
                      <span className={x.a > x.b ? 'text-white' : 'text-white/50'}>{x.a}</span>
                      <span className="text-white/30"> : </span>
                      <span className={x.b > x.a ? 'text-white' : 'text-white/50'}>{x.b}</span>
                    </>
                  )}
                </span>
              </div>
            ))}
        </div>
      )}
      {m.conflict && (
        <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-300">
          Divergência entre as fontes: {m.conflict}. O trecho divergente não pontua até as fontes baterem.
        </div>
      )}
      {m.syncedAt && (
        <div className={clsx('mt-3 flex items-center gap-1 text-[11px]', stale ? 'text-amber-400' : 'text-dim')}>
          Fonte: {(m.sources ?? []).join(' + ')}
          <span className="ml-auto">
            {stale ? 'sem atualização desde ' : 'atualizado '}
            {new Date(m.syncedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      )}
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
