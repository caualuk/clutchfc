'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import clsx from 'clsx'
import { CalendarClock, Clock, Crown, ExternalLink, Info, MapPin, Star, Tv, X } from 'lucide-react'
import { CAPTAIN_MULT, playerById } from '../../data/game'
import type { EsportsMatch, EsportsMatchDetail, EsportsTeam } from '../../data/types'
import { fmt, useGame } from '../../store/GameProvider'
import { Delta, LiveDot, PlayerAvatar, RolePill } from './index'
import { PlayerSheet } from './PlayerSheet'
import { Scoreboard } from './Scoreboard'
import { RealScoreboard } from './RealScoreboard'
import { dateTime, relativeTo } from '../../lib/when'
import { fetchJson } from '../../lib/fetchJson'

function Crest({ team, size = 48 }: { team: EsportsTeam | null; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center overflow-hidden rounded-xl bg-white/95 ring-1 ring-black/10" style={{ width: size, height: size, padding: size * 0.12 }}>
      {team?.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={team.logo} alt={team.name} className="size-full object-contain" />
      ) : (
        <span className="font-display text-[11px] font-black text-ink">{(team?.acronym ?? team?.name ?? 'TBD').slice(0, 3).toUpperCase()}</span>
      )}
    </span>
  )
}

/** Gaveta de uma partida real do circuito: mapas, elencos e stats fantasy de quem está no mercado. */
export function EsportsMatchSheet({ match, onClose }: { match: EsportsMatch | null; onClose: () => void }) {
  const [detail, setDetail] = useState<EsportsMatchDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [player, setPlayer] = useState<string | null>(null)

  useEffect(() => {
    if (!match) return
    setDetail(null)
    setError(null)
    let alive = true
    let loaded = false
    const load = () =>
      fetchJson<EsportsMatchDetail>(`/api/esports/match/${encodeURIComponent(String(match.id))}`)
        .then((d) => {
          if (!alive) return
          loaded = true
          setError(null)
          setDetail(d)
        })
        // atualização ao vivo que falhou não apaga o que já está na tela
        .catch((e: Error) => alive && !loaded && setError(e.message))
    void load()
    // partida ao vivo: atualiza os mapas a cada 45 s
    const t = match.status === 'running' ? setInterval(load, 45_000) : undefined
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [match])

  return (
    <>
      <AnimatePresence>
        {match && (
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
              <Header m={match} onClose={onClose} />
              <div className="space-y-6 p-5">
                {error ? (
                  <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-dim">{error}</p>
                ) : !detail ? (
                  <div className="space-y-3">
                    <div className="h-20 animate-pulse rounded-2xl bg-panel" />
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="h-72 animate-pulse rounded-3xl bg-panel" />
                      <div className="h-72 animate-pulse rounded-3xl bg-panel" />
                    </div>
                  </div>
                ) : (
                  <>
                    <Games m={match} d={detail} />
                    <LiveScoreboard match={match} onPlayer={setPlayer} />
                    <div className="grid gap-4 md:grid-cols-2">
                      {match.teams.map((t, i) => (
                        <Roster key={i} team={t} roster={detail.rosters.find((r) => r.teamId === t?.id)} onPlayer={setPlayer} />
                      ))}
                    </div>
                    <p className="flex gap-2 rounded-2xl border border-line bg-panel p-3 text-xs text-muted">
                      <Info className="mt-0.5 size-3.5 shrink-0 text-dim" />
                      Jogadores do mercado mostram preço, média, variação e os pontos da rodada — toque para ver a ficha completa. Kills, ADR e rating por jogador exigem o plano Historical da PandaScore.
                    </p>
                  </>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
      <PlayerSheet playerId={player} onClose={() => setPlayer(null)} />
    </>
  )
}

/**
 * Scoreboard da partida: stats reais por jogador (DRAFT5). Na rodada de teste, mostra o
 * mesmo scoreboard simulado do Ao vivo (atualizado em tempo real pelo stream do servidor).
 */
function LiveScoreboard({ match, onPlayer }: { match: EsportsMatch; onPlayer: (id: string) => void }) {
  const { state } = useGame()
  const inRound = state.matches.find((x) => x.meta?.extId != null && x.meta.extId === match.id)
  return (
    <section>
      <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-black tracking-widest text-dim uppercase">
        Scoreboard {inRound?.status === 'live' && <LiveDot />}
      </h3>
      {inRound && state.test ? <Scoreboard m={inRound} test onPlayer={onPlayer} /> : <RealScoreboard psId={match.id} onPlayer={onPlayer} />}
    </section>
  )
}

function Header({ m, onClose }: { m: EsportsMatch; onClose: () => void }) {
  const running = m.status === 'running'
  const finished = m.status === 'finished'
  return (
    <div className="relative border-b border-line bg-gradient-to-b from-white/[0.04] to-transparent p-5">
      <button onClick={onClose} className="absolute top-4 right-4 rounded-xl p-2 text-dim hover:bg-white/5 hover:text-white" aria-label="Fechar">
        <X className="size-5" />
      </button>
      <div className="mb-4 flex items-center gap-2 pr-10 text-[11px] font-bold tracking-widest text-dim uppercase">
        {running && <LiveDot />}
        <span className="truncate">{[m.league, m.serie || m.tournament, `MD${m.bestOf}`].filter(Boolean).join(' · ')}</span>
        <span className="shrink-0 text-white/60">{running ? '· AO VIVO' : finished ? '· FINAL' : ''}</span>
      </div>
      <div className="-mt-2 mb-4 flex items-center gap-1.5 text-xs font-semibold text-white/80">
        <CalendarClock className="size-3.5 text-dim" /> {dateTime(m.beginAt)}
        {relativeTo(m.beginAt) && <span className="font-normal text-dim">· {relativeTo(m.beginAt)}</span>}
      </div>
      <div className="flex items-center gap-3">
        {m.teams.map((t, i) => {
          const won = finished && m.winnerId != null && m.winnerId === t?.id
          const side = (
            <div key={i} className={clsx('flex min-w-0 flex-1 items-center gap-3', i === 1 && 'flex-row-reverse text-right', finished && !won && 'opacity-50')}>
              <Crest team={t} />
              <div className="min-w-0">
                <div className={clsx('truncate font-display text-lg font-black', won && 'text-up')}>{t?.name ?? 'A definir'}</div>
                {won && (
                  <div className={clsx('flex items-center gap-1 text-[10px] font-black tracking-widest text-up', i === 1 && 'justify-end')}>
                    <Crown className="size-3" /> VENCEDOR
                  </div>
                )}
              </div>
            </div>
          )
          return i === 0 ? (
            <div key="a" className="contents">
              {side}
              <div className="shrink-0 px-2 text-center font-display text-3xl font-black tabular">{running || finished ? `${m.score[0]} : ${m.score[1]}` : 'vs'}</div>
            </div>
          ) : (
            side
          )
        })}
      </div>
      {m.stream && (
        <a href={m.stream} target="_blank" rel="noreferrer noopener" className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline">
          <Tv className="size-3.5" /> Assistir <ExternalLink className="size-3" />
        </a>
      )}
    </div>
  )
}

function Games({ m, d }: { m: EsportsMatch; d: EsportsMatchDetail }) {
  const games = d.games.length ? d.games : Array.from({ length: m.bestOf }, (_, i) => ({ position: i + 1, status: 'not_started' as const, winnerId: null, minutes: null, map: null, rounds: null }))
  const name = (id: number | string | null) => m.teams.find((t) => t?.id === id)?.name ?? '—'
  return (
    <div className="grid gap-1.5">
      {games.map((g) => (
        <div key={g.position} className={clsx('flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm', g.status === 'running' ? 'bg-brand/10' : 'bg-panel')}>
          <span className="flex min-w-24 items-center gap-1.5 font-semibold">
            {g.status === 'running' && <LiveDot />} {g.map ?? `Mapa ${g.position}`}
          </span>
          {g.rounds && (
            <span className="font-mono text-sm font-black tabular">
              <span className={clsx(g.status === 'finished' && g.winnerId === m.teams[0]?.id && 'text-up')}>{g.rounds[String(m.teams[0]?.id)] ?? 0}</span>
              <span className="mx-1 text-dim">:</span>
              <span className={clsx(g.status === 'finished' && g.winnerId === m.teams[1]?.id && 'text-up')}>{g.rounds[String(m.teams[1]?.id)] ?? 0}</span>
            </span>
          )}
          {g.status === 'finished' ? (
            <span className="flex flex-1 items-center justify-end gap-1.5 truncate font-bold text-up">
              <Crown className="size-3.5" /> {name(g.winnerId)}
            </span>
          ) : (
            <span className="flex-1 text-right text-xs text-dim">{g.status === 'running' ? 'em andamento' : 'a jogar'}</span>
          )}
          <span className="flex w-16 shrink-0 items-center justify-end gap-1 font-mono text-xs text-dim">
            {g.minutes ? (
              <>
                <Clock className="size-3" /> {g.minutes} min
              </>
            ) : (
              ''
            )}
          </span>
        </div>
      ))}
    </div>
  )
}

function Roster({ team, roster, onPlayer }: { team: EsportsTeam | null; roster?: EsportsMatchDetail['rosters'][number]; onPlayer: (id: string) => void }) {
  const { state, lineupIds } = useGame()
  const players = roster?.players ?? []
  return (
    <section className="rounded-3xl border border-line bg-panel p-4">
      <div className="mb-3 flex items-center gap-2">
        <Crest team={team} size={26} />
        <span className="flex-1 truncate font-bold">{team?.name ?? 'A definir'}</span>
        <span className="text-xs text-dim">{players.length} jogadores</span>
      </div>
      {!players.length && <p className="rounded-xl bg-panel-2 p-4 text-center text-xs text-dim">Elenco não informado pela fonte.</p>}
      <div className="space-y-1.5">
        {players.map((x) => {
          const p = x.playerId ? playerById(x.playerId) : undefined
          const mine = !!p && lineupIds.includes(p.id)
          const cap = !!p && p.id === state.captainId
          const pts = p ? state.points[p.id] : undefined
          const body = (
            <>
              {p ? (
                <PlayerAvatar player={p} size={34} ring={mine ? '#FF6A13' : 'transparent'} />
              ) : (
                <span className="grid size-[34px] shrink-0 place-items-center overflow-hidden rounded-full bg-white/10 text-[10px] font-black text-white/70">
                  {x.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={x.photo} alt="" className="size-full object-cover object-top" />
                  ) : (
                    x.nick.slice(0, 3).toUpperCase()
                  )}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-extrabold uppercase">{x.nick}</span>
                  {cap && <Star className="size-3 shrink-0 fill-brand text-brand" />}
                  {p && <RolePill player={p} />}
                </div>
                <div className="flex items-center gap-1 truncate text-[11px] text-dim">
                  {p ? (
                    <>
                      méd {fmt(p.avg)} · CL$ {fmt(state.prices[p.id] ?? p.price)}
                    </>
                  ) : (
                    <>
                      {x.name !== x.nick && <span className="truncate">{x.name}</span>}
                      {x.country && (
                        <span className="flex shrink-0 items-center gap-0.5">
                          <MapPin className="size-3" /> {x.country}
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
              <div className="shrink-0 text-right">
                {p ? (
                  <>
                    <div className={clsx('font-mono text-sm font-bold tabular', pts === undefined ? 'text-dim' : pts > 0 ? 'text-up' : pts < 0 ? 'text-down' : 'text-white/60')}>
                      {pts === undefined ? '—' : fmt(pts)}
                    </div>
                    {mine && pts !== undefined ? (
                      <div className="text-[10px] text-brand">{cap ? `capitão ${fmt(pts * CAPTAIN_MULT)}` : 'seu time'}</div>
                    ) : (
                      <Delta value={state.variation[p.id]} money className="text-[10px]" />
                    )}
                  </>
                ) : (
                  <span className="rounded-md bg-white/5 px-1.5 py-0.5 text-[10px] text-dim">fora do mercado</span>
                )}
              </div>
            </>
          )
          return p ? (
            <button
              key={String(x.extId)}
              onClick={() => onPlayer(p.id)}
              className={clsx('flex w-full items-center gap-2.5 rounded-xl border p-2 text-left transition hover:bg-white/5', mine ? 'border-brand/40 bg-brand/5' : 'border-transparent')}
            >
              {body}
            </button>
          ) : (
            <div key={String(x.extId)} className="flex items-center gap-2.5 rounded-xl border border-transparent p-2">
              {body}
            </div>
          )
        })}
      </div>
    </section>
  )
}
