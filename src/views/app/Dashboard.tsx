'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ArrowRight, Radio, ShoppingCart, Swords } from 'lucide-react'
import { PLAYERS, teamById } from '../../data/game'
import { fmt, useGame } from '../../store/GameProvider'
import { CountUp, SpotlightCard } from '../../components/bits'
import { Button, Delta, LiveDot, PlayerAvatar, TeamBadge } from '../../components/ui'

export default function Dashboard() {
  const { state, partial, patrimonio, lineupIds, formation } = useGame()
  const root = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      gsap.from('[data-dash]', { y: 24, opacity: 0, stagger: 0.07, duration: 0.8, ease: 'power3.out' })
    },
    { scope: root },
  )

  const top = [...PLAYERS].sort((a, b) => (state.variation[b.id] ?? b.avg / 10) - (state.variation[a.id] ?? a.avg / 10)).slice(0, 5)
  const maxH = Math.max(10, ...state.history.map((h) => h.pts))
  const filled = lineupIds.length
  const cta =
    state.phase === 'aberto'
      ? { to: '/app/escalacao', label: filled < formation.slots.length ? 'Completar escalação' : 'Revisar e iniciar rodada', icon: Swords }
      : state.phase === 'aovivo'
        ? { to: '/app/ao-vivo', label: 'Acompanhar ao vivo', icon: Radio }
        : { to: '/app/mercado', label: 'Ver valorizações', icon: ShoppingCart }

  return (
    <div ref={root} className="space-y-6">
      <div data-dash>
        <p className="text-sm text-dim">Bem-vindo de volta,</p>
        <h1 className="font-display text-3xl font-black tracking-tight md:text-4xl">{state.user?.name}</h1>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div data-dash className="md:col-span-2">
          <SpotlightCard className="h-full p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-dim">
                  RODADA {state.rodada} {state.phase === 'aovivo' && <><LiveDot /> <span className="text-brand">AO VIVO</span></>}
                </div>
                <div className="mt-2 font-display text-5xl font-black md:text-6xl">
                  <CountUp to={state.phase === 'aberto' ? state.total : partial} decimals={2} duration={0.8} />
                </div>
                <div className="mt-1 text-sm text-dim">{state.phase === 'aberto' ? 'pontos acumulados' : 'parcial da rodada'}</div>
              </div>
              <Link href={cta.to}>
                <Button>
                  <cta.icon className="size-4" /> {cta.label} <ArrowRight className="size-4" />
                </Button>
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-line pt-5 text-sm">
              <div>
                <div className="text-dim">Patrimônio</div>
                <div className="tabular font-bold">CL$ {fmt(patrimonio)}</div>
              </div>
              <div>
                <div className="text-dim">Escalados</div>
                <div className="font-bold">
                  {filled}/{formation.slots.length}
                </div>
              </div>
              <div>
                <div className="text-dim">Formação</div>
                <div className="font-bold">{formation.name}</div>
              </div>
            </div>
          </SpotlightCard>
        </div>

        <div data-dash>
          <SpotlightCard className="h-full p-6">
            <div className="text-xs font-bold tracking-widest text-dim">HISTÓRICO</div>
            {state.history.length ? (
              <div className="mt-5 flex h-36 items-end gap-2">
                {state.history.slice(-8).map((h) => (
                  <div key={h.rodada} className="flex flex-1 flex-col items-center gap-1">
                    <span className="tabular text-[10px] text-dim">{fmt(h.pts, 0)}</span>
                    <div className="w-full rounded-t-md bg-gradient-to-t from-brand/40 to-brand" style={{ height: `${Math.max(4, (h.pts / maxH) * 100)}%` }} />
                    <span className="text-[10px] text-dim">R{h.rodada}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-6 text-sm text-dim">Sua primeira rodada aparece aqui assim que ela terminar.</p>
            )}
          </SpotlightCard>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div data-dash className="rounded-3xl border border-line bg-panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <span className="font-bold">Partidas da rodada</span>
            <Link href="/app/ao-vivo" className="text-xs font-semibold text-brand">ver todas</Link>
          </div>
          <div className="space-y-2">
            {state.matches.map((m) => {
              const A = teamById(m.a)
              const B = teamById(m.b)
              return (
                <div key={m.id} className="flex items-center justify-between rounded-2xl bg-panel-2 px-4 py-3">
                  <div className="flex w-24 items-center gap-2 text-sm font-bold">
                    <TeamBadge team={A} size={22} /> {A.tag}
                  </div>
                  <div className="text-center">
                    <div className="font-display text-lg font-black tabular">
                      {m.status === 'upcoming' ? 'vs' : `${m.mapsA} : ${m.mapsB}`}
                    </div>
                    <div className="font-mono text-[10px] text-dim">
                      {m.status === 'live' && m.map
                        ? m.scoreA + m.scoreB > 0
                          ? `${m.map} ${m.scoreA}-${m.scoreB}`
                          : m.map
                        : m.status === 'upcoming' && m.beginAt
                          ? new Date(m.beginAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
                          : `${fmt(m.oddA)} · MD${m.bestOf} · ${fmt(m.oddB)}`}
                    </div>
                  </div>
                  <div className="flex w-24 items-center justify-end gap-2 text-sm font-bold">
                    {B.tag} <TeamBadge team={B} size={22} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div data-dash className="rounded-3xl border border-line bg-panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <span className="font-bold">{Object.keys(state.variation).length ? 'Maiores valorizações' : 'Destaques do mercado'}</span>
            <Link href="/app/mercado" className="text-xs font-semibold text-brand">mercado</Link>
          </div>
          <div className="space-y-2">
            {top.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-2xl bg-panel-2 px-3 py-2.5">
                <PlayerAvatar player={p} size={38} ring="transparent" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-extrabold uppercase">{p.nick}</div>
                  <div className="text-xs text-dim">{teamById(p.teamId).name}</div>
                </div>
                <div className="text-right">
                  <div className="tabular text-sm font-bold">CL$ {fmt(state.prices[p.id])}</div>
                  {state.variation[p.id] !== undefined ? <Delta value={state.variation[p.id]} money className="text-xs" /> : <span className="text-xs text-dim">méd {fmt(p.avg)}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
