'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import clsx from 'clsx'
import { BadgeCheck, BarChart3, Coins, ExternalLink, Gauge, Info, MapPin, Target, TrendingUp, X } from 'lucide-react'
import { playerById, ROLE_LABEL, teamById } from '../../data/game'
import type { PlayerDetail } from '../../data/types'
import { fmt, minToValorize, useGame } from '../../store/GameProvider'
import { Delta, PlayerAvatar, RolePill, ROLE_ICON, TeamBadge } from './index'

/** Gaveta com o desempenho de um jogador: dados, histórico fantasy e estatísticas reais. */
export function PlayerSheet({ playerId, onClose }: { playerId: string | null; onClose: () => void }) {
  const { state } = useGame()
  const [detail, setDetail] = useState<PlayerDetail | null>(null)
  const p = playerId ? playerById(playerId) : undefined

  useEffect(() => {
    if (!playerId) return
    setDetail(null)
    fetch(`/api/players/${encodeURIComponent(playerId)}`)
      .then((r) => r.json())
      .then(setDetail)
      .catch(() => {})
  }, [playerId])

  const team = p ? teamById(p.teamId) : undefined
  const RoleIcon = p ? ROLE_ICON[p.role] : Target
  const odd = p ? state.matches.find((m) => m.a === p.teamId || m.b === p.teamId) : undefined
  const fantasyMax = Math.max(10, ...(detail?.fantasy.map((f) => Math.abs(f.pts)) ?? []))

  return (
    <AnimatePresence>
      {p && team && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
          <motion.aside
            data-lenis-prevent
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 280, damping: 32 }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col overflow-y-auto border-l border-line bg-ink-2"
            role="dialog"
            aria-label={`Desempenho de ${p.nick}`}
          >
            <div className="relative overflow-hidden border-b border-line p-6" style={{ background: `linear-gradient(160deg, ${team.color}33, transparent 70%)` }}>
              <button onClick={onClose} className="absolute top-4 right-4 rounded-xl p-2 text-dim hover:bg-white/5 hover:text-white" aria-label="Fechar">
                <X className="size-5" />
              </button>
              <div className="flex items-center gap-5">
                <PlayerAvatar player={p} size={96} ring={team.color} />
                <div className="min-w-0">
                  <div className="truncate font-display text-3xl font-black uppercase">{p.nick}</div>
                  <div className="truncate text-sm text-muted">{p.name}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="flex items-center gap-1.5">
                      <TeamBadge team={team} size={18} /> {team.name}
                    </span>
                    {p.country && (
                      <span className="flex items-center gap-1 text-dim">
                        <MapPin className="size-3" /> {p.country}
                      </span>
                    )}
                    {p.verified && (
                      <span className="flex items-center gap-1 text-up" title="Time conferido entre as fontes de dados">
                        <BadgeCheck className="size-3" /> elenco conferido
                      </span>
                    )}
                    {p.wiki && (
                      <a href={p.wiki} target="_blank" rel="noreferrer noopener" className="flex items-center gap-1 text-dim hover:text-white hover:underline">
                        Perfil externo <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                  {p.photoCredit && <div className="mt-1 text-[10px] text-dim">Foto: {p.photoCredit}</div>}
                </div>
              </div>
            </div>

            <div className="space-y-6 p-6">
              <div className="flex items-center gap-2 text-sm">
                <RoleIcon className="size-4 text-brand" />
                <span className="font-bold">{ROLE_LABEL[p.role]}</span>
                <RolePill player={p} />
                {p.roleEstimated && (
                  <span className="flex items-center gap-1 text-xs text-dim" title="A fonte de dados não informa a função dos jogadores de CS">
                    <Info className="size-3" /> função estimada
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { icon: Coins, label: 'Preço', value: `CL$ ${fmt(state.prices[p.id] ?? p.price)}`, extra: <Delta value={state.variation[p.id]} money className="text-xs" /> },
                  { icon: BarChart3, label: 'Média', value: fmt(p.avg) },
                  { icon: TrendingUp, label: 'Mín. p/ valorizar', value: fmt(minToValorize(p)) },
                  { icon: Gauge, label: 'Odd da partida', value: odd ? fmt(odd.a === p.teamId ? odd.oddA : odd.oddB) : '—' },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl border border-line bg-panel p-3">
                    <div className="flex items-center gap-1.5 text-xs text-dim">
                      <s.icon className="size-3.5" /> {s.label}
                    </div>
                    <div className="mt-1 font-display text-lg font-black tabular">{s.value}</div>
                    {s.extra}
                  </div>
                ))}
              </div>

              <section>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
                  <BarChart3 className="size-4 text-brand" /> Pontos fantasy por rodada
                </h3>
                {!detail ? (
                  <div className="h-28 animate-pulse rounded-2xl bg-panel" />
                ) : detail.fantasy.length ? (
                  <div className="flex h-32 items-end gap-1.5 rounded-2xl border border-line bg-panel p-3">
                    {detail.fantasy.map((f) => (
                      <div key={f.rodada} className="flex max-w-10 flex-1 flex-col items-center gap-1" title={`Rodada ${f.rodada}: ${fmt(f.pts)}`}>
                        <span className="font-mono text-[9px] text-dim">{fmt(f.pts, 0)}</span>
                        <div
                          className={clsx('w-full rounded-t', f.pts >= 0 ? 'bg-gradient-to-t from-brand/40 to-brand' : 'bg-down/70')}
                          style={{ height: `${Math.max(4, (Math.abs(f.pts) / fantasyMax) * 70)}px` }}
                        />
                        <span className="text-[9px] text-dim">R{f.rodada}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-2xl border border-dashed border-line p-4 text-sm text-dim">Ainda sem rodadas disputadas na plataforma.</p>
                )}
              </section>

              <section>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
                  <Target className="size-4 text-brand" /> Estatísticas reais
                </h3>
                {!detail ? (
                  <div className="h-20 animate-pulse rounded-2xl bg-panel" />
                ) : detail.stats ? (
                  <div className="grid grid-cols-2 gap-2">
                    {detail.stats.map((s) => (
                      <div key={s.label} className="rounded-xl bg-panel px-3 py-2">
                        <div className="text-[11px] text-dim">{s.label}</div>
                        <div className="font-bold tabular">{s.value}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="flex gap-2 rounded-2xl border border-line bg-panel p-4 text-sm text-muted">
                    <Info className="mt-0.5 size-4 shrink-0 text-dim" /> {detail.statsNote}
                  </p>
                )}
              </section>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
