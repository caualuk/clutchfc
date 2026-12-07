'use client'

import { motion } from 'motion/react'
import clsx from 'clsx'
import { Plus } from 'lucide-react'
import { ROLE_LABEL, playerById, type Formation } from '../../data/game'
import { fmt } from '../../store/GameProvider'
import { PlayerAvatar, PointPop } from './index'

interface Props {
  formation: Formation
  lineup: Record<string, string | null>
  captainId: string | null
  points?: Record<string, number>
  pulses?: Record<string, { delta: number; n: number }>
  live?: boolean
  clubTag?: string
  onSlot?: (slotKey: string) => void
  className?: string
}

/** Radar estilizado (sites A/B, mid, rotas) — o "campo" do Clutch FC. */
export function MapArt() {
  return (
    <svg viewBox="0 0 400 560" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
      <defs>
        <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,255,255,0.05)" strokeWidth="2" />
        </pattern>
      </defs>
      <g fill="rgba(255,255,255,0.035)" stroke="rgba(255,255,255,0.13)" strokeWidth="1.5">
        {/* site A */}
        <rect x="22" y="22" width="130" height="120" rx="8" />
        {/* site B */}
        <rect x="248" y="22" width="130" height="120" rx="8" />
        {/* mid */}
        <rect x="160" y="170" width="80" height="190" rx="8" />
        {/* rotas */}
        <path d="M60 142v120h100" fill="none" />
        <path d="M340 142v120H240" fill="none" />
        <path d="M200 360v80" fill="none" />
        {/* spawn */}
        <rect x="90" y="440" width="220" height="98" rx="10" />
      </g>
      <rect x="160" y="170" width="80" height="190" fill="url(#hatch)" />
      <circle cx="87" cy="82" r="22" fill="none" stroke="rgba(255,106,19,0.35)" strokeDasharray="4 4" />
      <circle cx="313" cy="82" r="22" fill="none" stroke="rgba(255,106,19,0.35)" strokeDasharray="4 4" />
      <text x="40" y="132" fill="rgba(255,255,255,0.09)" fontSize="56" fontWeight="900" fontFamily="Montserrat">A</text>
      <text x="318" y="132" fill="rgba(255,255,255,0.09)" fontSize="56" fontWeight="900" fontFamily="Montserrat">B</text>
      <text x="200" y="525" textAnchor="middle" fill="rgba(255,255,255,0.12)" fontSize="11" letterSpacing="4" fontFamily="JetBrains Mono">
        SPAWN
      </text>
    </svg>
  )
}

export function TacticalMap({ formation, lineup, captainId, points = {}, pulses = {}, live, clubTag = 'CFC', onSlot, className }: Props) {
  return (
    <div
      className={clsx(
        'noise relative aspect-[400/560] w-full overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-b from-[#17271f] to-[#0b1411] shadow-[inset_0_0_80px_rgba(0,0,0,0.6)]',
        className,
      )}
    >
      <MapArt />
      <div className="absolute top-[3.5%] left-1/2 -translate-x-1/2 font-display text-sm font-extrabold tracking-tight text-white/30">
        CLUTCH<span className="text-brand/60">FC</span>
      </div>

      {formation.slots.map((slot, i) => {
        const pid = lineup[slot.key]
        const p = pid ? playerById(pid) : undefined
        const pts = p ? (points[p.id] ?? 0) * (p.id === captainId ? 1.5 : 1) : 0
        return (
          <motion.button
            layout
            key={slot.key}
            type="button"
            onClick={() => onSlot?.(slot.key)}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1, left: `${slot.x}%`, top: `${slot.y}%` }}
            transition={{ type: 'spring', stiffness: 260, damping: 22, delay: i * 0.05 }}
            className="group absolute flex w-[26%] -translate-x-1/2 flex-col items-center gap-1 outline-none"
          >
            <div className="relative">
              {p ? (
                <PlayerAvatar
                  player={p}
                  size={58}
                  ring={p.id === captainId ? '#FF6A13' : p.role === 'COACH' ? '#a1a1aa' : '#fff'}
                  className="transition-transform duration-300 group-hover:scale-110"
                />
              ) : (
                <div className="grid size-[58px] place-items-center rounded-full border-2 border-dashed border-white/30 bg-black/30 text-white/60 transition group-hover:border-brand group-hover:text-brand">
                  <Plus className="size-6" />
                </div>
              )}
              {p && p.id === captainId && (
                <span className="absolute -top-1 -left-1 grid size-5 place-items-center rounded-full bg-brand font-display text-[10px] font-black text-ink ring-2 ring-ink">C</span>
              )}
              {p && <PointPop pulse={pulses[p.id]} />}
            </div>
            <span className="max-w-full truncate rounded-md bg-black/50 px-1.5 text-[11px] font-extrabold tracking-wide text-white backdrop-blur">
              {p ? p.nick.toUpperCase() : ROLE_LABEL[slot.role].toUpperCase()}
            </span>
            {p && live ? (
              <span className={clsx('tabular font-mono text-[11px] font-bold', pts > 0 ? 'text-up' : pts < 0 ? 'text-down' : 'text-white/50')}>{fmt(pts)}</span>
            ) : (
              p && <span className="font-mono text-[10px] font-bold tracking-widest text-white/45">{slot.role === 'COACH' ? 'TEC' : slot.role}</span>
            )}
          </motion.button>
        )
      })}

      {/* escudo do clube */}
      <div className="absolute right-[7%] bottom-[5%] flex flex-col items-center">
        <svg viewBox="0 0 60 70" className="w-[58px] drop-shadow-[0_8px_20px_rgba(255,106,19,0.45)]">
          <defs>
            <linearGradient id="club" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FF8A3D" />
              <stop offset="1" stopColor="#B4380A" />
            </linearGradient>
          </defs>
          <path d="M6 4h48v32c0 14-11 23-24 30C17 59 6 50 6 36z" fill="url(#club)" stroke="#fff" strokeWidth="3" />
          <text x="30" y="40" textAnchor="middle" fontSize="14" fontWeight="900" fill="#07080A" fontFamily="Montserrat">
            {clubTag.slice(0, 3).toUpperCase()}
          </text>
        </svg>
        <span className="mt-1 rounded bg-brand px-1.5 font-mono text-[9px] font-black text-ink">PRO</span>
      </div>
    </div>
  )
}
