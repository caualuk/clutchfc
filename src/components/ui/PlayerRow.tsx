'use client'

import { motion } from 'motion/react'
import clsx from 'clsx'
import type { ReactNode } from 'react'
import { ROLE_LABEL, teamById, type Player } from '../../data/game'
import { fmt, useGame } from '../../store/GameProvider'
import { Delta, PlayerAvatar, PointPop } from './index'

/** Linha de jogador no estilo da lista de escalação (nome, função/time, pontos e variação). */
export function PlayerRow({ player, right, captain, onClick, index = 0 }: { player: Player; right?: ReactNode; captain?: boolean; onClick?: () => void; index?: number }) {
  const { state } = useGame()
  const team = teamById(player.teamId)
  const pts = state.points[player.id]
  const showPts = state.phase !== 'aberto'
  const mult = captain ? 1.5 : 1
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.03, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      onClick={onClick}
      className={clsx(
        'group relative flex items-center gap-3.5 rounded-2xl border bg-panel p-3 pr-4 transition',
        captain ? 'border-brand/40' : 'border-line',
        onClick && 'cursor-pointer hover:border-white/20 hover:bg-panel-2',
      )}
    >
      <div className="relative">
        <PlayerAvatar player={player} size={48} ring={captain ? '#FF6A13' : 'transparent'} />
        <PointPop pulse={state.pulses[player.id]} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-extrabold tracking-tight uppercase">{player.nick}</span>
          {captain && <span className="rounded bg-brand px-1 font-display text-[9px] font-black text-ink">C</span>}
        </div>
        <div className="truncate text-xs text-dim">
          <span className="font-bold text-muted">{ROLE_LABEL[player.role].toUpperCase()}</span> · {team.name}
        </div>
      </div>
      {right ?? (
        <div className="text-right">
          <div className={clsx('tabular font-display text-lg font-extrabold', !showPts ? 'text-white/40' : (pts ?? 0) * mult >= 0 ? 'text-up' : 'text-down')}>
            {showPts ? fmt((pts ?? 0) * mult) : '---'}
          </div>
          <div className="text-xs">
            <span className="text-dim">CL$ {fmt(state.prices[player.id])} </span>
            <Delta value={state.variation[player.id]} className="text-[11px]" />
          </div>
        </div>
      )}
    </motion.div>
  )
}
