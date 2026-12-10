'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import clsx from 'clsx'
import { ArrowLeft, Bot, Check, EyeOff, Lock, UserMinus, UserPlus, Users } from 'lucide-react'
import type { Profile } from '../../data/types'
import { playerById, ROLE_LABEL, type Role } from '../../data/game'
import { lineupScore } from '../../data/rules'
import { fmt, useGame } from '../../store/GameProvider'
import { Button } from '../../components/ui'
import { PlayerRow } from '../../components/ui/PlayerRow'
import { PlayerSheet } from '../../components/ui/PlayerSheet'
import { SpotlightCard } from '../../components/bits'

export default function Perfil({ id }: { id: string }) {
  const { state } = useGame()
  const [p, setP] = useState<Profile | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [player, setPlayer] = useState<string | null>(null)
  const live = state.phase === 'aovivo'

  const load = useCallback(
    () =>
      fetch(`/api/profile/${encodeURIComponent(id)}`, { cache: 'no-store' })
        .then(async (r) => {
          const d = await r.json()
          if (!r.ok) throw new Error(d.error)
          setP(d)
        })
        .catch((e) => setErr((e as Error).message)),
    [id],
  )
  // recarrega quando a fase muda (escalação aparece ao fechar o mercado)
  useEffect(() => {
    void load()
  }, [load, state.phase])

  const act = async (action: string) => {
    if (!p) return
    setErr(null)
    const r = await fetch('/api/social/friends', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, userId: p.userId }) })
    if (!r.ok) setErr((await r.json()).error)
    await load()
  }

  if (err && !p) return <div className="rounded-2xl border border-line bg-panel p-8 text-center text-sm text-dim">{err}</div>
  if (!p) return <div className="h-96 animate-pulse rounded-3xl bg-panel" />

  const ids = p.lineup ? (p.lineup.slots.map((s) => s.playerId).filter(Boolean) as string[]) : []
  // parcial calculada com os pontos ao vivo do próprio cliente (SSE)
  const partial = live && p.lineup ? lineupScore(ids, p.lineup.captainId, state.points) : 0
  const isMe = p.relation === 'me'
  const recent = p.history.slice(-12)
  const maxPts = Math.max(1, ...recent.map((h) => Math.abs(h.pts)))

  return (
    <div>
      <Link href="/app/amigos" className="mb-4 inline-flex items-center gap-1.5 text-sm text-dim hover:text-white">
        <ArrowLeft className="size-4" /> Amigos
      </Link>

      {/* cabeçalho */}
      <div className="flex flex-wrap items-center gap-4 rounded-3xl border border-line bg-panel p-5 md:p-6">
        <div className="grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-brand/40 to-brand/5 font-display text-2xl font-black">{p.club.slice(0, 2).toUpperCase()}</div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-2xl font-black tracking-tight md:text-3xl">{p.club}</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-dim">
            <span className="flex items-center gap-1">
              {p.bot && <Bot className="size-3.5" aria-label="bot" />}
              {p.name}
            </span>
            <span>· {p.friendCount} {p.friendCount === 1 ? 'amigo' : 'amigos'}</span>
            <span>· desde {new Date(p.since).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })}</span>
          </div>
        </div>
        {!isMe && (
          <div className="flex gap-2">
            {p.relation === 'none' && (
              <Button onClick={() => act('request')} className="px-4 py-2.5">
                <UserPlus className="size-4" /> Adicionar
              </Button>
            )}
            {p.relation === 'incoming' && (
              <Button onClick={() => act('accept')} className="px-4 py-2.5">
                <Check className="size-4" /> Aceitar pedido
              </Button>
            )}
            {p.relation === 'outgoing' && (
              <Button variant="outline" onClick={() => act('cancel')} className="px-4 py-2.5">
                Pedido enviado · cancelar
              </Button>
            )}
            {p.relation === 'friend' && (
              <Button variant="outline" onClick={() => act('remove')} className="px-4 py-2.5">
                <Users className="size-4 text-up" /> Amigos <UserMinus className="size-4 text-dim" />
              </Button>
            )}
          </div>
        )}
      </div>
      {err && <p className="mt-2 text-sm text-down">{err}</p>}

      {/* números */}
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Posição na liga" value={p.position ? `${p.position}º` : '—'} accent />
        <Stat label="Pontos totais" value={fmt(p.total + partial)} />
        <Stat label="Média por rodada" value={p.avg !== null ? fmt(p.avg) : '—'} />
        <Stat label="Melhor rodada" value={p.best !== null ? fmt(p.best) : '—'} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* escalação */}
        <section>
          <h2 className="mb-3 flex items-center justify-between text-xs font-bold tracking-widest text-dim uppercase">
            <span>{isMe ? 'Sua escalação' : 'Escalação'}{p.lineup && ` · ${p.lineup.formationName}`}</span>
            {live && p.lineup && <span className="font-mono text-up normal-case">parcial +{fmt(partial)}</span>}
          </h2>
          {!p.lineup ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line px-4 py-12 text-center text-sm text-dim">
              <EyeOff className="size-6" />
              <span className="font-bold text-white">Escalação oculta enquanto o mercado está aberto</span>
              <span>Ela aparece aqui assim que o mercado fechar e a rodada começar.</span>
            </div>
          ) : !ids.length ? (
            <div className="rounded-2xl border border-dashed border-line px-4 py-12 text-center text-sm text-dim">Nenhum jogador escalado nesta rodada.</div>
          ) : (
            <div className="space-y-2">
              {p.lineup.slots.map((s, i) => {
                const pl = s.playerId ? playerById(s.playerId) : undefined
                if (!pl)
                  return (
                    <div key={s.key} className="flex items-center gap-3 rounded-2xl border border-dashed border-line p-3 text-sm text-dim">
                      <Lock className="size-4" /> {ROLE_LABEL[s.role as Role] ?? s.role} · vazio
                    </div>
                  )
                const cap = p.lineup!.captainId === pl.id
                const pts = state.points[pl.id]
                return (
                  <PlayerRow
                    key={s.key}
                    index={i}
                    player={pl}
                    captain={cap}
                    onClick={() => setPlayer(pl.id)}
                    right={
                      <div className="text-right">
                        <div className={clsx('tabular font-display font-extrabold', state.phase === 'aberto' ? 'text-muted' : (pts ?? 0) >= 0 ? 'text-up' : 'text-down')}>
                          {state.phase === 'aberto' ? `CL$ ${fmt(state.prices[pl.id] ?? pl.price)}` : fmt((pts ?? 0) * (cap ? 1.5 : 1))}
                        </div>
                      </div>
                    }
                  />
                )
              })}
            </div>
          )}
        </section>

        {/* histórico */}
        <section>
          <h2 className="mb-3 text-xs font-bold tracking-widest text-dim uppercase">Últimas rodadas</h2>
          <div className="rounded-2xl border border-line bg-panel p-4">
            {recent.length ? (
              <div className="space-y-2">
                {recent
                  .slice()
                  .reverse()
                  .map((h) => (
                    <div key={h.rodada} className="flex items-center gap-3 text-sm">
                      <span className="w-16 text-xs text-dim">Rodada {h.rodada}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/5">
                        <div className={clsx('h-full rounded-full', h.pts >= 0 ? 'bg-brand' : 'bg-down')} style={{ width: `${(Math.abs(h.pts) / maxPts) * 100}%` }} />
                      </div>
                      <span className="tabular w-14 text-right font-bold">{fmt(h.pts)}</span>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-dim">Ainda sem rodadas encerradas.</p>
            )}
          </div>
        </section>
      </div>

      <PlayerSheet playerId={player} onClose={() => setPlayer(null)} />
    </div>
  )
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <SpotlightCard className="p-4">
      <div className="text-xs text-dim">{label}</div>
      <div className={clsx('mt-1 font-display text-2xl font-black md:text-3xl', accent && 'text-brand')}>{value}</div>
    </SpotlightCard>
  )
}
