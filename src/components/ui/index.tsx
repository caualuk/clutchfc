'use client'

import { AnimatePresence, motion } from 'motion/react'
import clsx from 'clsx'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import Link from 'next/link'
import { ArrowDownRight, ArrowUpRight, ClipboardList, Crosshair, Eye, Flag, Footprints, Shield, type LucideIcon } from 'lucide-react'
import { ROLE_LABEL, ROLE_SHORT, teamById, type Player, type Role, type Team } from '../../data/game'
import { fmt, signed } from '../../data/rules'

/** ícone de cada função (usado em pílulas, filtros e glossário) */
export const ROLE_ICON: Record<Role, LucideIcon> = {
  AWP: Crosshair,
  ENTRY: Footprints,
  LURKER: Eye,
  IGL: Flag,
  SUPORTE: Shield,
  COACH: ClipboardList,
}

export function Logo({ className, to = '/' }: { className?: string; to?: string }) {
  return (
    <Link href={to} className={clsx('group inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 64 64" className="size-8 transition-transform duration-500 group-hover:rotate-[-8deg]">
        <path d="M14 8h36l8 10v24L32 58 6 42V18z" fill="#FF6A13" />
        <path d="M40 24a10 10 0 1 0 0 16" stroke="#07080A" strokeWidth="6" fill="none" strokeLinecap="round" />
      </svg>
      <span className="font-display text-lg font-extrabold tracking-tight">
        CLUTCH<span className="text-brand">FC</span>
      </span>
    </Link>
  )
}

export function TeamBadge({ team, size = 20, className }: { team: Team; size?: number; className?: string }) {
  if (team.logo)
    return (
      <span
        className={clsx('inline-grid shrink-0 place-items-center rounded-[28%] bg-white/95 shadow-sm ring-1 ring-black/10', className)}
        style={{ width: size, height: size, padding: Math.max(1, size * 0.1) }}
        title={team.name}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={team.logo} alt={team.name} className="size-full object-contain" loading="lazy" />
      </span>
    )
  return (
    <svg viewBox="0 0 40 46" width={size} height={size * 1.15} className={className} aria-label={team.name}>
      <defs>
        <linearGradient id={`tb-${team.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={team.color} />
          <stop offset="1" stopColor={team.color2} />
        </linearGradient>
      </defs>
      <path d="M4 3h32v22c0 9-7 15-16 18C11 40 4 34 4 25z" fill={`url(#tb-${team.id})`} stroke="#fff" strokeWidth="2.5" />
      <text x="20" y="25" textAnchor="middle" fontSize={team.tag.length > 3 ? 9 : 11} fontWeight="900" fill="#fff" fontFamily="Inter" style={{ paintOrder: 'stroke' }} stroke="#0008" strokeWidth="2">
        {team.tag}
      </text>
    </svg>
  )
}

/** Foto oficial do jogador (PandaScore) ou avatar ilustrado gerado por código. */
export function PlayerAvatar({ player, size = 56, ring, className }: { player: Player; size?: number; ring?: string; className?: string }) {
  const team = teamById(player.teamId)
  const isCoach = player.role === 'COACH'
  if (player.photo)
    return (
      <div className={clsx('relative shrink-0', className)} style={{ width: size, height: size }}>
        <div
          className="size-full overflow-hidden rounded-full"
          style={{ background: `linear-gradient(135deg, ${team.color}cc, ${team.color2})`, boxShadow: `0 0 0 ${size > 50 ? 3 : 2}px ${ring ?? '#fff'}` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={player.photo} alt={player.nick} loading="lazy" className={clsx('size-full', isCoach ? 'object-contain p-[18%]' : 'object-cover object-top')} />
        </div>
        {!isCoach && <TeamBadge team={team} size={Math.max(14, size * 0.34)} className="absolute -right-1 -bottom-1 drop-shadow" />}
      </div>
    )
  return (
    <div className={clsx('relative shrink-0', className)} style={{ width: size, height: size }}>
      <svg viewBox="0 0 64 64" width={size} height={size} className="rounded-full" style={{ boxShadow: `0 0 0 ${size > 50 ? 3 : 2}px ${ring ?? '#fff'}` }}>
        <defs>
          <linearGradient id={`av-${player.id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={team.color} stopOpacity="0.9" />
            <stop offset="1" stopColor={team.color2} />
          </linearGradient>
          <clipPath id={`avc-${player.id}`}>
            <circle cx="32" cy="32" r="32" />
          </clipPath>
        </defs>
        <g clipPath={`url(#avc-${player.id})`}>
          <rect width="64" height="64" fill={`url(#av-${player.id})`} />
          <path d="M0 64c2-14 14-20 32-20s30 6 32 20z" fill="#0B0D10" />
          <circle cx="32" cy="27" r="12" fill="#1B1E24" />
          {isCoach ? (
            <path d="M18 24c0-10 28-10 28 0z" fill="#0B0D10" />
          ) : (
            <>
              <path d="M18 27a14 14 0 0 1 28 0" stroke="#0B0D10" strokeWidth="3" fill="none" />
              <rect x="15" y="24" width="6" height="10" rx="3" fill="#0B0D10" />
              <rect x="43" y="24" width="6" height="10" rx="3" fill="#0B0D10" />
            </>
          )}
          <text x="32" y="60" textAnchor="middle" fontSize="9" fontWeight="800" fill={team.color} fontFamily="Inter">
            {player.nick.slice(0, 3).toUpperCase()}
          </text>
        </g>
      </svg>
      <TeamBadge team={team} size={Math.max(14, size * 0.34)} className="absolute -right-1 -bottom-1 drop-shadow" />
    </div>
  )
}

export function RolePill({ player, className }: { player: Player; className?: string }) {
  const Icon = ROLE_ICON[player.role]
  return (
    <span
      title={`${ROLE_LABEL[player.role]}${player.roleEstimated ? ' (função estimada)' : ''}`}
      className={clsx('inline-flex items-center gap-1 rounded-md bg-white/8 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-muted', className)}
    >
      <Icon className="size-3" />
      {ROLE_SHORT[player.role]}
    </span>
  )
}

export function Delta({ value, money = false, className }: { value: number | undefined; money?: boolean; className?: string }) {
  if (value === undefined || value === 0) return <span className={clsx('tabular text-dim', className)}>{money ? 'CL$ 0,00' : '—'}</span>
  const up = value > 0
  return (
    <span className={clsx('tabular inline-flex items-center gap-0.5', up ? 'text-up' : 'text-down', className)}>
      {money ? `${up ? '+' : '-'}CL$ ${fmt(Math.abs(value))}` : signed(value)}
      {up ? <ArrowUpRight className="size-[1.1em]" /> : <ArrowDownRight className="size-[1.1em]" />}
    </span>
  )
}

/** "+1,40" que sobe e some quando o jogador pontua ao vivo. */
export function PointPop({ pulse }: { pulse?: { delta: number; n: number } }) {
  return (
    <AnimatePresence>
      {pulse && pulse.delta !== 0 && (
        <motion.span
          key={pulse.n}
          initial={{ opacity: 0, y: 6, scale: 0.7 }}
          animate={{ opacity: 1, y: -18, scale: 1 }}
          exit={{ opacity: 0, y: -30 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className={clsx(
            'pointer-events-none absolute -top-2 left-1/2 z-20 -translate-x-1/2 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold shadow-lg',
            pulse.delta > 0 ? 'bg-up text-ink' : 'bg-down text-white',
          )}
        >
          {signed(pulse.delta)}
        </motion.span>
      )}
    </AnimatePresence>
  )
}

export function Button({
  children,
  variant = 'primary',
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'outline'; children: ReactNode }) {
  return (
    <button
      {...rest}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-all duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40',
        variant === 'primary' && 'bg-gradient-to-b from-brand-2 to-brand text-ink shadow-[0_10px_30px_-10px_rgba(255,106,19,0.7)] hover:brightness-110',
        variant === 'ghost' && 'bg-white/5 text-white hover:bg-white/10',
        variant === 'outline' && 'border border-line text-white hover:border-white/25 hover:bg-white/5',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function LiveDot({ className }: { className?: string }) {
  return <span className={clsx('live-dot inline-block size-2 rounded-full bg-brand', className)} />
}
