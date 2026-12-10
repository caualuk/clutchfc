'use client'

import { useEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import { Crosshair, ExternalLink, LayoutList, Star } from 'lucide-react'
import { CAPTAIN_MULT, playerById } from '../../data/game'
import type { RealGame, RealMatchStats, RealPlayerLine } from '../../data/types'
import { fmt, useGame } from '../../store/GameProvider'
import { ScoreboardUnavailable } from './Scoreboard'
import { fetchJson } from '../../lib/fetchJson'

/** busca as stats reais da partida; enquanto não for final, atualiza a cada 90 s */
export function useRealStats(psId: number | string | null | undefined) {
  const [stats, setStats] = useState<RealMatchStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setStats(null)
    setLoading(true)
    setFailed(false)
    if (psId == null || !/^\d+$/.test(String(psId))) return setLoading(false)
    let alive = true
    let timer: ReturnType<typeof setTimeout>
    const load = () =>
      fetchJson<{ stats: RealMatchStats | null }>(`/api/esports/match/${psId}/stats`)
        .then((d) => {
          if (!alive) return
          setFailed(false)
          setStats(d.stats)
          if (d.stats && !d.stats.final) timer = setTimeout(load, 90_000)
        })
        .catch(() => {
          if (!alive) return
          // falha de conexão não é "partida não coberta": avisa e tenta de novo
          setFailed(true)
          timer = setTimeout(load, 15_000)
        })
        .finally(() => alive && setLoading(false))
    void load()
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [psId])
  return { stats, loading, failed }
}

interface Agg extends RealPlayerLine {
  rounds: number
}

const COLS = 'grid-cols-[minmax(170px,1.6fr)_80px_repeat(4,44px)_56px_52px_56px_52px_52px_44px_64px]'

/** Scoreboard com stats reais (K/A/D, ADR, KAST, rating da fonte) — aba geral e uma por mapa. */
export function RealScoreboard({ psId, onPlayer }: { psId: number | string | null | undefined; onPlayer: (id: string) => void }) {
  const { stats, loading, failed } = useRealStats(psId)
  if (loading && !stats) return <div className="h-40 animate-pulse rounded-2xl bg-panel" />
  if (failed && !stats)
    return <div className="rounded-2xl border border-dashed border-line p-4 text-center text-sm text-dim">Não foi possível carregar o scoreboard agora. Tentando de novo…</div>
  const games = stats?.games.filter((g) => g.players.length) ?? []
  if (!stats) return <ScoreboardUnavailable uncovered={psId != null && /^\d+$/.test(String(psId))} />
  if (!games.length) return <ScoreboardUnavailable />
  return <Board stats={stats} games={games} onPlayer={onPlayer} />
}

function Board({ stats, games, onPlayer }: { stats: RealMatchStats; games: RealGame[]; onPlayer: (id: string) => void }) {
  const { state, lineupIds } = useGame()
  const [tab, setTab] = useState<'all' | number>('all')

  const view = useMemo(() => {
    const chosen = tab === 'all' ? games : games.filter((_, i) => i === tab)
    const lines = new Map<number, Agg>()
    for (const g of chosen) {
      const rounds = Object.values(g.score).reduce((s, n) => s + n, 0) || 1
      for (const p of g.players) {
        const cur = lines.get(p.extId)
        if (!cur) {
          lines.set(p.extId, { ...p, rounds, adr: p.adr * rounds, kast: p.kast * rounds, rating: p.rating * rounds })
          continue
        }
        cur.k += p.k
        cur.a += p.a
        cur.d += p.d
        cur.hs += p.hs
        cur.fkDiff += p.fkDiff
        cur.flashAssists += p.flashAssists
        cur.adr += p.adr * rounds
        cur.kast += p.kast * rounds
        cur.rating += p.rating * rounds
        cur.rounds += rounds
      }
    }
    // ADR, KAST e rating: média ponderada pelos rounds de cada mapa
    const rows = [...lines.values()].map((l) => ({ ...l, adr: l.adr / l.rounds, kast: l.kast / l.rounds, rating: l.rating / l.rounds }))
    const teamIds = stats.teams.length ? stats.teams.map((t) => t.extId) : [...new Set(rows.map((r) => r.teamExtId))]
    const score = (tid: number) =>
      tab === 'all' ? chosen.filter((g) => g.winnerExtId === tid).length : (chosen[0]?.score[String(tid)] ?? 0)
    return {
      sides: teamIds.slice(0, 2).map((tid) => ({
        tid,
        team: stats.teams.find((t) => t.extId === tid),
        score: score(tid),
        rows: rows.filter((r) => r.teamExtId === tid).sort((x, y) => y.rating - x.rating),
      })),
    }
  }, [tab, games, stats])

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {(['all', ...games.map((_, i) => i)] as ('all' | number)[]).map((t) => (
          <button
            key={String(t)}
            onClick={() => setTab(t)}
            className={clsx('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold tracking-wider uppercase transition', tab === t ? 'bg-brand text-ink' : 'bg-panel-2 text-muted hover:text-white')}
          >
            {t === 'all' ? <LayoutList className="size-3.5" /> : <Crosshair className="size-3.5" />}
            {t === 'all' ? 'Geral' : games[t].map}
            {t !== 'all' && games[t].status === 'running' && <span className="size-1.5 rounded-full bg-current" />}
          </button>
        ))}
        <span className="ml-auto rounded-md bg-up/15 px-2 py-1 text-[10px] font-black tracking-widest text-up">DADOS REAIS</span>
      </div>

      <div data-lenis-prevent className="overflow-x-auto rounded-2xl border border-line">
        <div className="min-w-[880px]">
          {view.sides.map((s, i) => (
            <div key={s.tid} className={clsx(i > 0 && 'border-t-4 border-ink-2')}>
              <div className={clsx(COLS, 'grid items-center gap-2 bg-panel-2 px-3 py-2.5 text-[10px] font-bold tracking-widest text-dim')}>
                <div className="flex items-center gap-2 text-sm tracking-normal">
                  <span className={clsx('font-display text-lg font-black tabular', s.score > (view.sides[1 - i]?.score ?? 0) ? 'text-up' : 'text-down')}>{s.score}</span>
                  {s.team?.logo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.team.logo} alt="" className="size-5 rounded bg-white/95 object-contain p-0.5" />
                  )}
                  <span className="truncate font-bold text-white">{s.team?.name ?? 'Time'}</span>
                </div>
                <span className="text-center">RATING</span>
                <span className="text-center">K</span>
                <span className="text-center">A</span>
                <span className="text-center">D</span>
                <span className="text-center">+/−</span>
                <span className="text-center">ADR</span>
                <span className="text-center">K/D</span>
                <span className="text-center">KAST</span>
                <span className="text-center">HS%</span>
                <span className="text-center" title="Primeiros abates − primeiras mortes">ENTRY</span>
                <span className="text-center" title="Assistências com flash">FA</span>
                <span className="text-right">PTS</span>
              </div>
              {s.rows.map((r) => {
                const player = r.playerId ? playerById(r.playerId) : undefined
                const own = !!r.playerId && lineupIds.includes(r.playerId)
                const cap = !!r.playerId && r.playerId === state.captainId
                const pts = r.playerId ? state.points[r.playerId] : undefined
                const diff = r.k - r.d
                const tone = r.rating >= 1.1 ? 'text-up' : r.rating < 0.9 ? 'text-down' : 'text-white'
                const bar = r.rating >= 1.1 ? 'bg-up' : r.rating < 0.9 ? 'bg-down' : 'bg-white/60'
                const photo = player?.photo ?? r.photo
                return (
                  <button
                    key={r.extId}
                    disabled={!r.playerId}
                    onClick={() => r.playerId && onPlayer(r.playerId)}
                    className={clsx(
                      COLS,
                      'grid w-full items-center gap-2 border-t border-line px-3 py-2 text-left text-sm transition enabled:hover:bg-white/[0.04]',
                      own && 'bg-brand/[0.06] shadow-[inset_3px_0_0_#FF6A13]',
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className={clsx('grid size-[34px] shrink-0 place-items-center overflow-hidden rounded-full bg-white/10 text-[10px] font-black', own && 'ring-2 ring-brand')}>
                        {photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={photo} alt="" className="size-full object-cover object-top" />
                        ) : (
                          r.nick.slice(0, 2).toUpperCase()
                        )}
                      </span>
                      <span className="truncate font-bold">{r.nick}</span>
                      {cap && <Star className="size-3 shrink-0 fill-brand text-brand" />}
                      {!r.playerId && <span className="text-[10px] text-dim">fora do mercado</span>}
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <span className={clsx('font-display text-base font-black tabular', tone)}>{r.rating.toFixed(2)}</span>
                      <span className="h-1 w-14 overflow-hidden rounded-full bg-white/10">
                        <span className={clsx('block h-full rounded-full', bar)} style={{ width: `${Math.min(100, (r.rating / 1.6) * 100)}%` }} />
                      </span>
                    </div>
                    <span className="text-center tabular">{r.k}</span>
                    <span className="text-center tabular text-muted">{r.a}</span>
                    <span className="text-center tabular text-muted">{r.d}</span>
                    <span className={clsx('text-center font-bold tabular', diff > 0 ? 'text-up' : diff < 0 ? 'text-down' : 'text-dim')}>{diff > 0 ? `+${diff}` : diff}</span>
                    <span className="text-center tabular">{fmt(r.adr, 1)}</span>
                    <span className="text-center tabular">{fmt(r.d ? r.k / r.d : r.k, 2)}</span>
                    <span className="text-center tabular">{fmt(r.kast, 1)}%</span>
                    <span className="text-center tabular text-muted">{r.k ? Math.round((r.hs / r.k) * 100) : 0}%</span>
                    <span className={clsx('text-center tabular', r.fkDiff > 0 ? 'text-up' : r.fkDiff < 0 ? 'text-down' : 'text-dim')}>{r.fkDiff > 0 ? `+${r.fkDiff}` : r.fkDiff}</span>
                    <span className="text-center tabular text-muted">{r.flashAssists}</span>
                    <span className="text-right">
                      <span className={clsx('font-mono font-bold tabular', pts === undefined ? 'text-dim' : pts >= 0 ? 'text-up' : 'text-down')}>{pts === undefined ? '—' : fmt(pts)}</span>
                      {own && cap && pts !== undefined && <span className="block text-[10px] text-brand">×{CAPTAIN_MULT} = {fmt(pts * CAPTAIN_MULT)}</span>}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-dim">
        Fonte:
        <a href={stats.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-muted hover:text-white">
          DRAFT5 <ExternalLink className="size-3" />
        </a>
        · rating, ADR e KAST da própria fonte
        {!stats.final && ' · atualiza a cada 90 s'}
      </p>
    </div>
  )
}
