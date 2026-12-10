'use client'

import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { Crosshair, Info, LayoutList, Lock, Star } from 'lucide-react'
import { CAPTAIN_MULT, playerById, teamById, type Player } from '../../data/game'
import type { PlayerLine } from '../../data/types'
import { fmt, useGame, type Match } from '../../store/GameProvider'
import { PlayerAvatar, RolePill } from './index'

interface Row {
  player: Player
  line: PlayerLine
  rounds: number
  rating: number
}

/**
 * Rating estimado no estilo "Rating 2.0" (aproximação pública): combina KAST,
 * kills, mortes, impacto (kills + assists) e ADR por round.
 */
export function ratingOf(l: PlayerLine, rounds: number) {
  if (!rounds) return 0
  const kpr = l.k / rounds
  const dpr = l.d / rounds
  const apr = l.a / rounds
  const adr = l.dmg / rounds
  const kast = (l.kast / rounds) * 100
  const impact = 2.13 * kpr + 0.42 * apr - 0.41
  return Math.max(0, 0.0073 * kast + 0.3591 * kpr - 0.5329 * dpr + 0.2372 * impact + 0.0032 * adr + 0.1587)
}

const sum = (a: PlayerLine, b: PlayerLine): PlayerLine => ({
  k: a.k + b.k,
  a: a.a + b.a,
  d: a.d + b.d,
  dmg: a.dmg + b.dmg,
  hs: a.hs + b.hs,
  kast: a.kast + b.kast,
  fk: a.fk + b.fk,
  fd: a.fd + b.fd,
})
const ZERO: PlayerLine = { k: 0, a: 0, d: 0, dmg: 0, hs: 0, kast: 0, fk: 0, fd: 0 }

const COLS = 'grid-cols-[minmax(170px,1.6fr)_96px_repeat(4,44px)_56px_52px_56px_52px_56px_64px]'

/** aviso quando ainda não há stats por jogador para a partida */
export function ScoreboardUnavailable({ test, outOfRound }: { test?: boolean; outOfRound?: boolean }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-line bg-panel p-4 text-sm text-muted">
      <Lock className="mt-0.5 size-4 shrink-0 text-dim" />
      <div>
        <div className="font-bold text-white">Scoreboard por jogador</div>
        {test
          ? 'As estatísticas aparecem assim que o primeiro round for simulado.'
          : `K/A/D, ADR, KAST e rating de cada jogador exigem uma fonte de stats individuais (FACEIT Data API ou PandaScore Historical/Live) — no plano atual a PandaScore só informa o resultado dos mapas.${outOfRound ? ' Esta partida também não faz parte da rodada do Clutch FC.' : ''}`}
      </div>
    </div>
  )
}

/** Scoreboard por jogador da partida: aba geral e uma por mapa. */
export function Scoreboard({ m, test, onPlayer }: { m: Match; test: boolean; onPlayer: (id: string) => void }) {
  const { state, lineupIds } = useGame()
  const maps = m.maps.filter((x) => x.players && Object.keys(x.players).length)
  const [tab, setTab] = useState<'all' | number>('all')

  const view = useMemo(() => {
    const chosen = tab === 'all' ? maps : maps.filter((_, i) => i === tab)
    const rounds = chosen.reduce((s, x) => s + x.a + x.b, 0)
    const lines: Record<string, PlayerLine> = {}
    for (const x of chosen) for (const [id, l] of Object.entries(x.players ?? {})) lines[id] = sum(lines[id] ?? ZERO, l)
    const side = (teamId: string): Row[] =>
      Object.entries(lines)
        .map(([id, line]) => ({ player: playerById(id)!, line, rounds, rating: ratingOf(line, rounds) }))
        .filter((r) => r.player && r.player.teamId === teamId)
        .sort((x, y) => y.rating - x.rating)
    const score = tab === 'all' ? [m.mapsA, m.mapsB] : [chosen[0]?.a ?? 0, chosen[0]?.b ?? 0]
    return { rounds, a: side(m.a), b: side(m.b), score }
  }, [tab, maps, m])

  if (!maps.length) return <ScoreboardUnavailable test={test} />

  // chance de vitória pela odd (normalizada)
  const pa = 1 / m.oddA
  const pb = 1 / m.oddB
  const winPct = [pa / (pa + pb), pb / (pa + pb)]

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {(['all', ...maps.map((_, i) => i)] as ('all' | number)[]).map((t) => (
          <button
            key={String(t)}
            onClick={() => setTab(t)}
            className={clsx('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold tracking-wider uppercase transition', tab === t ? 'bg-brand text-ink' : 'bg-panel-2 text-muted hover:text-white')}
          >
            {t === 'all' ? <LayoutList className="size-3.5" /> : <Crosshair className="size-3.5" />}
            {t === 'all' ? 'Geral' : maps[t].name}
            {t !== 'all' && maps[t].status === 'live' && <span className="size-1.5 rounded-full bg-current" />}
          </button>
        ))}
        {test && <span className="ml-auto rounded-md bg-amber-400/15 px-2 py-1 text-[10px] font-black tracking-widest text-amber-300">SIMULADO · TESTE</span>}
      </div>

      <div data-lenis-prevent className="overflow-x-auto rounded-2xl border border-line">
        <div className="min-w-[860px]">
          {(['a', 'b'] as const).map((s, i) => (
            <TeamTable
              key={s}
              teamId={m[s]}
              score={view.score[i]}
              won={view.score[i] > view.score[1 - i]}
              winPct={winPct[i]}
              rows={s === 'a' ? view.a : view.b}
              points={state.points}
              mine={lineupIds}
              captainId={state.captainId}
              onPlayer={onPlayer}
              first={i === 0}
            />
          ))}
        </div>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-[11px] text-dim">
        <Info className="size-3" /> Rating estimado a partir de KAST, kills, mortes, assistências e ADR · {view.rounds} rounds
      </p>
    </div>
  )
}

function TeamTable({
  teamId,
  score,
  won,
  winPct,
  rows,
  points,
  mine,
  captainId,
  onPlayer,
  first,
}: {
  teamId: string
  score: number
  won: boolean
  winPct: number
  rows: Row[]
  points: Record<string, number>
  mine: string[]
  captainId: string | null
  onPlayer: (id: string) => void
  first: boolean
}) {
  const team = teamById(teamId)
  return (
    <div className={clsx(!first && 'border-t-4 border-ink-2')}>
      <div className={clsx(COLS, 'grid items-center gap-2 bg-panel-2 px-3 py-2.5 text-[10px] font-bold tracking-widest text-dim')}>
        <div className="flex items-center gap-2 text-sm tracking-normal">
          <span className={clsx('font-display text-lg font-black tabular', won ? 'text-up' : 'text-down')}>{score}</span>
          <span className="truncate font-bold text-white">{team.name}</span>
          <span className="text-[11px] font-normal text-dim">{fmt(winPct * 100, 1)}% de vitória</span>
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
        <span className="text-right">PTS</span>
      </div>
      {rows.map((r) => {
        const { line: l, rounds } = r
        const diff = l.k - l.d
        const own = mine.includes(r.player.id)
        const cap = r.player.id === captainId
        const pts = points[r.player.id]
        const tone = r.rating >= 1.1 ? 'text-up' : r.rating < 0.9 ? 'text-down' : 'text-white'
        const bar = r.rating >= 1.1 ? 'bg-up' : r.rating < 0.9 ? 'bg-down' : 'bg-white/60'
        return (
          <button
            key={r.player.id}
            onClick={() => onPlayer(r.player.id)}
            className={clsx(COLS, 'grid w-full items-center gap-2 border-t border-line px-3 py-2 text-left text-sm transition hover:bg-white/[0.04]', own && 'bg-brand/[0.06] shadow-[inset_3px_0_0_#FF6A13]')}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <PlayerAvatar player={r.player} size={34} ring={own ? '#FF6A13' : 'transparent'} />
              <span className="truncate font-bold">{r.player.nick}</span>
              {cap && <Star className="size-3 shrink-0 fill-brand text-brand" />}
              <RolePill player={r.player} />
            </div>
            <div className="flex flex-col items-center gap-1">
              <span className={clsx('font-display text-base font-black tabular', tone)}>{r.rating.toFixed(2)}</span>
              <span className="h-1 w-14 overflow-hidden rounded-full bg-white/10">
                <span className={clsx('block h-full rounded-full', bar)} style={{ width: `${Math.min(100, (r.rating / 1.6) * 100)}%` }} />
              </span>
            </div>
            <span className="text-center tabular">{l.k}</span>
            <span className="text-center tabular text-muted">{l.a}</span>
            <span className="text-center tabular text-muted">{l.d}</span>
            <span className={clsx('text-center font-bold tabular', diff > 0 ? 'text-up' : diff < 0 ? 'text-down' : 'text-dim')}>{diff > 0 ? `+${diff}` : diff}</span>
            <span className="text-center tabular">{fmt(rounds ? l.dmg / rounds : 0, 1)}</span>
            <span className="text-center tabular">{fmt(l.d ? l.k / l.d : l.k, 2)}</span>
            <span className="text-center tabular">{rounds ? Math.round((l.kast / rounds) * 100) : 0}%</span>
            <span className="text-center tabular text-muted">{l.k ? Math.round((l.hs / l.k) * 100) : 0}%</span>
            <span className={clsx('text-center tabular', l.fk - l.fd > 0 ? 'text-up' : l.fk - l.fd < 0 ? 'text-down' : 'text-dim')}>
              {l.fk}-{l.fd}
            </span>
            <span className="text-right">
              <span className={clsx('font-mono font-bold tabular', pts === undefined ? 'text-dim' : pts >= 0 ? 'text-up' : 'text-down')}>{pts === undefined ? '—' : fmt(pts)}</span>
              {own && cap && pts !== undefined && <span className="block text-[10px] text-brand">×{CAPTAIN_MULT} = {fmt(pts * CAPTAIN_MULT)}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
