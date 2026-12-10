'use client'

import { lazy, Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'motion/react'
import clsx from 'clsx'
import { Bot, Crown, Medal } from 'lucide-react'
import type { LeagueRow } from '../../data/types'
import { fmt, useGame } from '../../store/GameProvider'
import { SpotlightCard } from '../../components/bits'

const Podium3D = lazy(() => import('../../three/Podium3D'))

export default function Ligas() {
  const { state } = useGame()
  const showPartial = state.phase === 'aovivo'
  const [league, setLeague] = useState<LeagueRow[] | null>(null)

  // liga real do servidor: atualiza a cada 4s durante a rodada e a cada mudança de fase
  useEffect(() => {
    let alive = true
    const load = () =>
      fetch('/api/league', { cache: 'no-store' })
        .then((r) => r.json())
        .then((d: LeagueRow[]) => alive && setLeague(d))
        .catch(() => {})
    void load()
    const t = setInterval(load, showPartial ? 4000 : 20000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [showPartial, state.phase])

  const rows = (league ?? []).map((r) => ({ ...r, id: r.userId }))
  if (!league) return <div className="h-96 animate-pulse rounded-3xl bg-panel" />

  const myPos = rows.findIndex((r) => r.me) + 1

  return (
    <div>
      <h1 className="font-display text-3xl font-black tracking-tight md:text-4xl">Ligas</h1>
      <p className="mt-1 mb-6 text-sm text-dim">Liga geral · {rows.length} clubes · atualizada pelo servidor</p>

      <div className="mb-6">
        <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-panel" />}>
          <Podium3D top={rows.slice(0, 3).map((r) => ({ club: r.club, total: r.total + r.partial, me: r.me }))} />
        </Suspense>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <SpotlightCard className="p-5">
          <div className="text-xs text-dim">Sua posição</div>
          <div className="mt-1 font-display text-4xl font-black text-brand">{myPos || '—'}º</div>
        </SpotlightCard>
        <SpotlightCard className="p-5">
          <div className="text-xs text-dim">Pontos totais</div>
          <div className="mt-1 font-display text-4xl font-black">{fmt((rows.find((r) => r.me)?.total ?? state.total) + (rows.find((r) => r.me)?.partial ?? 0))}</div>
        </SpotlightCard>
        <SpotlightCard className="p-5">
          <div className="text-xs text-dim">Líder</div>
          <div className="mt-1 truncate font-display text-2xl font-black">{rows[0]?.club ?? '—'}</div>
        </SpotlightCard>
      </div>

      <div className="overflow-hidden rounded-3xl border border-line bg-panel">
        {rows.map((r, i) => (
          <motion.div
            layout
            key={r.id}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className={clsx('border-b border-line last:border-0', r.me && 'bg-brand/8')}
          >
            <Link href={`/app/perfil/${r.id}`} className="flex items-center gap-4 px-4 py-3.5 transition hover:bg-white/3">
            <span className={clsx('w-7 text-center font-display font-black', i < 3 ? 'text-brand' : 'text-dim')}>
              {i === 0 ? <Crown className="mx-auto size-5" /> : i < 3 ? <Medal className="mx-auto size-5" /> : i + 1}
            </span>
            <div className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-white/15 to-white/5 font-display text-sm font-black">{r.club.slice(0, 2).toUpperCase()}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-bold">
                {r.club} {r.me && <span className="ml-1 rounded bg-brand px-1.5 text-[10px] font-black text-ink">VOCÊ</span>}
              </div>
              <div className="flex items-center gap-1 text-xs text-dim">
                {r.bot && <Bot className="size-3" aria-label="bot" />}
                {r.name}
              </div>
            </div>
            {showPartial && <span className="tabular hidden font-mono text-sm text-up sm:block">+{fmt(r.partial)}</span>}
            <span className="tabular w-20 text-right font-display font-extrabold">{fmt(r.total + r.partial)}</span>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
