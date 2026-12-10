'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import clsx from 'clsx'
import { AlertTriangle, CalendarDays, CircleUserRound, Database, LayoutGrid, LogOut, Radio, ShoppingCart, Swords, Timer, Trophy, Users, Wifi, WifiOff, X } from 'lucide-react'
import { fmt, useGame } from '../../store/GameProvider'
import { LiveDot, Logo } from '../../components/ui'
import { TestPanel } from '../../components/ui/TestPanel'

const NAV = [
  { to: '/app', label: 'Início', icon: LayoutGrid, end: true },
  { to: '/app/escalacao', label: 'Escalação', icon: Swords },
  { to: '/app/mercado', label: 'Mercado', icon: ShoppingCart },
  { to: '/app/ao-vivo', label: 'Ao vivo', icon: Radio },
  { to: '/app/partidas', label: 'Partidas', icon: CalendarDays },
  { to: '/app/ligas', label: 'Ligas', icon: Trophy },
  { to: '/app/amigos', label: 'Amigos', icon: Users },
]

export const PHASE_LABEL = { aberto: 'ABERTO', aovivo: 'AO VIVO', encerrado: 'ENCERRADO' } as const

/** contagem regressiva até o fim da fase atual */
export function useCountdown(endsAt: number | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!endsAt) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [endsAt])
  if (!endsAt) return null
  const s = Math.max(0, Math.round((endsAt - now) / 1000))
  // o mercado fecha no horário do primeiro jogo real: pode faltar horas ou dias
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return d ? `${d}d ${h}h` : h ? `${h}h${mm}` : `${mm}:${ss}`
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { state, dispatch, partial, patrimonio, error, clearError } = useGame()
  const pathname = usePathname()
  const countdown = useCountdown(state.phaseEndsAt)
  const isActive = (n: (typeof NAV)[number]) => (n.end ? pathname === n.to : pathname.startsWith(n.to) || (n.to === '/app/amigos' && pathname.startsWith('/app/perfil')))

  useEffect(() => {
    if (!error) return
    const t = setTimeout(clearError, 4000)
    return () => clearTimeout(t)
  }, [error, clearError])

  return (
    <div className="min-h-[100dvh] bg-ink pb-24 lg:pb-0 lg:pl-64">
      {/* sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-ink-2 p-5 lg:flex">
        <Logo to="/app" />
        <Link href={`/app/perfil/${state.user.id}`} className="mt-8 block rounded-2xl border border-line bg-panel p-4 transition hover:border-white/20" title="Ver meu perfil">
          <div className="text-xs text-dim">Clube</div>
          <div className="truncate font-display text-base font-extrabold">{state.user.club}</div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div>
              <div className="text-dim">Patrimônio</div>
              <div className="tabular font-bold">CL$ {fmt(patrimonio)}</div>
            </div>
            <div>
              <div className="text-dim">Total</div>
              <div className="tabular font-bold text-brand">{fmt(state.total)}</div>
            </div>
          </div>
        </Link>
        <nav className="mt-6 flex flex-col gap-1">
          {NAV.map((n) => {
            const active = isActive(n)
            return (
              <Link
                key={n.to}
                href={n.to}
                className={clsx('relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition', active ? 'text-white' : 'text-dim hover:bg-white/5 hover:text-white')}
              >
                {active && <motion.span layoutId="side-active" className="absolute inset-0 rounded-xl bg-brand/12 ring-1 ring-brand/30" />}
                <n.icon className={clsx('relative size-4', active && 'text-brand')} />
                <span className="relative">{n.label}</span>
                {n.to === '/app/ao-vivo' && state.phase === 'aovivo' && <LiveDot className="relative ml-auto" />}
              </Link>
            )
          })}
        </nav>
        <div className="mt-auto space-y-2">
          <div className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-[11px] text-dim" title="Fonte dos times e jogadores">
            <Database className="size-3.5" />
            {state.source === 'pandascore' ? 'Dados reais · PandaScore' : 'Dados de demonstração'}
          </div>
          <Link
            href="/app/conta"
            className={clsx('flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition hover:bg-white/5 hover:text-white', pathname === '/app/conta' ? 'text-white' : 'text-dim')}
          >
            <CircleUserRound className="size-4" /> Conta
          </Link>
          <button
            onClick={() => dispatch({ type: 'logout' })}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-dim transition hover:bg-white/5 hover:text-white"
          >
            <LogOut className="size-4" /> Sair
          </button>
        </div>
      </aside>

      {/* barra de status (estilo cartola: patrimônio / mercado / parcial) */}
      <div className="sticky top-0 z-30 border-b border-line bg-ink/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-8">
          <div className="flex items-center gap-3 lg:hidden">
            <Logo to="/app" />
            <Link href="/app/conta" aria-label="Conta" className="text-dim hover:text-white">
              <CircleUserRound className="size-5" />
            </Link>
          </div>
          <div className="hidden items-center gap-3 text-sm text-dim lg:flex">
            <span>
              Rodada <span className="font-bold text-white">{state.rodada}</span>
            </span>
            <span className={clsx('flex items-center gap-1 text-xs', state.online ? 'text-up' : 'text-down')} title={state.online ? 'Conectado ao servidor' : 'Reconectando…'}>
              {state.online ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
              {state.online ? 'ao vivo' : 'reconectando'}
            </span>
          </div>
          <div className="flex items-center gap-5 text-right md:gap-8">
            <Stat label="PATRIMÔNIO" value={`CL$ ${fmt(patrimonio)}`} />
            <div>
              <div className="text-[10px] font-bold tracking-widest text-dim">MERCADO</div>
              <div className={clsx('flex items-center justify-end gap-1.5 text-sm font-bold', state.phase === 'aovivo' ? 'text-brand' : state.phase === 'aberto' ? 'text-up' : 'text-muted')}>
                {state.phase === 'aovivo' && <LiveDot />}
                {state.phase === 'aovivo' ? 'FECHADO' : PHASE_LABEL[state.phase]}
                {countdown && (
                  <span className="flex items-center gap-1 font-mono text-xs text-muted">
                    <Timer className="size-3" />
                    {countdown}
                  </span>
                )}
              </div>
            </div>
            <Stat label="PARCIAL" value={fmt(partial)} className={partial >= 0 ? 'text-up' : 'text-down'} />
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.main
          key={pathname}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8"
        >
          {/* convidado: lembra de salvar o clube com login e senha */}
          {state.user.guest && pathname !== '/app/conta' && (
            <Link
              href="/app/conta"
              className="mb-5 flex items-center gap-3 rounded-2xl border border-brand/40 bg-brand/[0.06] px-4 py-3 text-sm text-muted transition hover:border-brand"
            >
              <AlertTriangle className="size-4 shrink-0 text-brand" />
              <span>
                Você está como <b className="text-white">convidado</b>: se sair, perde o clube. <span className="font-semibold text-brand">Criar login e senha →</span>
              </span>
            </Link>
          )}
          {children}
        </motion.main>
      </AnimatePresence>

      <TestPanel />

      {/* toast de erro vindo da API */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-down/40 bg-panel-2 px-4 py-3 text-sm shadow-2xl lg:bottom-8"
            role="alert"
          >
            <AlertTriangle className="size-4 text-down" />
            {error}
            <button onClick={clearError} aria-label="Fechar" className="text-dim hover:text-white">
              <X className="size-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* bottom nav mobile */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink-2/95 backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-7">
          {NAV.map((n) => {
            const active = isActive(n)
            return (
              <Link key={n.to} href={n.to} className={clsx('relative flex flex-col items-center gap-1 py-3 text-[10px] font-semibold', active ? 'text-brand' : 'text-dim')}>
                {active && <motion.span layoutId="bottom-active" className="absolute top-0 h-0.5 w-10 rounded-full bg-brand" />}
                <n.icon className="size-5" />
                {n.label}
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

function Stat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div>
      <div className="text-[10px] font-bold tracking-widest text-dim">{label}</div>
      <div className={clsx('tabular text-sm font-bold', className)}>{value}</div>
    </div>
  )
}
