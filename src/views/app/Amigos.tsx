'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import clsx from 'clsx'
import { Bot, Check, ChevronRight, Copy, Crown, LogOut, Plus, Search, UserMinus, UserPlus, Users, X } from 'lucide-react'
import type { Community, FriendsPayload, Relation, SocialUser } from '../../data/types'
import { fmt, useGame } from '../../store/GameProvider'
import { Button } from '../../components/ui'

type Social = FriendsPayload & { communities: Community[] }

async function call<T>(url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
  const d = await r.json()
  if (!r.ok) throw new Error(d.error ?? 'Erro inesperado.')
  return d as T
}

export default function Amigos() {
  const { state } = useGame()
  const [data, setData] = useState<Social | null>(null)
  const [tab, setTab] = useState<'amigos' | 'comunidades'>('amigos')
  const [err, setErr] = useState<string | null>(null)
  const live = state.phase === 'aovivo'

  const load = useCallback(() => call<Social>('/api/social').then(setData).catch((e) => setErr(e.message)), [])
  useEffect(() => {
    void load()
    const t = setInterval(load, live ? 5000 : 30000)
    return () => clearInterval(t)
  }, [load, live])

  const run = async (fn: () => Promise<unknown>) => {
    setErr(null)
    try {
      await fn()
      await load()
    } catch (e) {
      setErr((e as Error).message)
    }
  }
  const friendAct = (action: string, userId: number) => run(() => call('/api/social/friends', { action, userId }))
  const commAct = (body: Record<string, unknown>) => run(() => call('/api/social/communities', body))

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-black tracking-tight md:text-4xl">Amigos</h1>
          <p className="mt-1 text-sm text-dim">Adicione amigos, crie comunidades e acompanhe as escalações deles.</p>
        </div>
        <Link href={`/app/perfil/${state.user.id}`} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-semibold text-muted transition hover:border-white/25 hover:text-white">
          Meu perfil <ChevronRight className="size-4" />
        </Link>
      </div>

      <div className="mt-6 mb-6 inline-flex rounded-xl border border-line bg-panel p-1">
        {(['amigos', 'comunidades'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={clsx('rounded-lg px-4 py-2 text-sm font-bold capitalize transition', tab === t ? 'bg-brand text-ink' : 'text-dim hover:text-white')}
          >
            {t}
            {t === 'amigos' && !!data?.incoming.length && <span className="ml-2 rounded-full bg-down px-1.5 text-[10px] text-white">{data.incoming.length}</span>}
          </button>
        ))}
      </div>

      {err && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-down/40 bg-down/10 px-4 py-2.5 text-sm" role="alert">
          {err}
          <button onClick={() => setErr(null)} aria-label="Fechar">
            <X className="size-4" />
          </button>
        </div>
      )}

      {!data ? (
        <div className="h-72 animate-pulse rounded-3xl bg-panel" />
      ) : tab === 'amigos' ? (
        <FriendsTab data={data} live={live} onAct={friendAct} />
      ) : (
        <CommunitiesTab data={data} live={live} meId={state.user.id} onAct={commAct} />
      )}
    </div>
  )
}

// ---------------------------------------------------------------- amigos
function FriendsTab({ data, live, onAct }: { data: Social; live: boolean; onAct: (a: string, id: number) => Promise<void> }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<(SocialUser & { relation: Relation })[] | null>(null)

  useEffect(() => {
    if (q.trim().length < 2) return setResults(null)
    const t = setTimeout(() => {
      call<(SocialUser & { relation: Relation })[]>(`/api/social/search?q=${encodeURIComponent(q.trim())}`)
        .then(setResults)
        .catch(() => setResults([]))
    }, 250)
    return () => clearTimeout(t)
  }, [q, data])

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        {!!data.incoming.length && (
          <Section title="Pedidos de amizade">
            {data.incoming.map((u) => (
              <UserLine key={u.userId} u={u} live={live}>
                <button onClick={() => onAct('accept', u.userId)} className="rounded-lg bg-up/15 p-2 text-up hover:bg-up/25" aria-label="Aceitar">
                  <Check className="size-4" />
                </button>
                <button onClick={() => onAct('decline', u.userId)} className="rounded-lg bg-white/5 p-2 text-dim hover:text-white" aria-label="Recusar">
                  <X className="size-4" />
                </button>
              </UserLine>
            ))}
          </Section>
        )}

        <Section title={`Seus amigos · ${data.friends.length}`}>
          {data.friends.length ? (
            data.friends.map((u, i) => (
              <UserLine key={u.userId} u={u} live={live} pos={i + 1} href={`/app/perfil/${u.userId}`}>
                <button
                  onClick={(e) => {
                    e.preventDefault()
                    void onAct('remove', u.userId)
                  }}
                  className="rounded-lg p-2 text-dim opacity-60 hover:bg-white/5 hover:text-down hover:opacity-100"
                  aria-label="Desfazer amizade"
                  title="Desfazer amizade"
                >
                  <UserMinus className="size-4" />
                </button>
              </UserLine>
            ))
          ) : (
            <Empty>Você ainda não tem amigos aqui. Busque pelo nome do técnico ou do clube.</Empty>
          )}
        </Section>

        {!!data.outgoing.length && (
          <Section title="Pedidos enviados">
            {data.outgoing.map((u) => (
              <UserLine key={u.userId} u={u} live={live}>
                <button onClick={() => onAct('cancel', u.userId)} className="rounded-lg bg-white/5 px-3 py-1.5 text-xs font-bold text-dim hover:text-white">
                  Cancelar
                </button>
              </UserLine>
            ))}
          </Section>
        )}
      </div>

      <div>
        <Section title="Adicionar amigos">
          <label className="flex items-center gap-2 rounded-xl border border-line bg-ink-2 px-3 py-2.5 focus-within:border-brand/50">
            <Search className="size-4 text-dim" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome do técnico ou do clube" className="w-full bg-transparent text-sm outline-none placeholder:text-dim" />
          </label>
          <div className="mt-3 space-y-2">
            {results === null ? (
              <p className="px-1 text-xs text-dim">Digite ao menos 2 letras.</p>
            ) : results.length ? (
              results.map((u) => (
                <UserLine key={u.userId} u={u} live={live} compact href={`/app/perfil/${u.userId}`}>
                  <RelationButton rel={u.relation} onAct={(a) => onAct(a, u.userId)} />
                </UserLine>
              ))
            ) : (
              <p className="px-1 text-xs text-dim">Nenhum técnico encontrado.</p>
            )}
          </div>
        </Section>
        <p className="mt-3 px-1 text-xs text-dim">
          A escalação dos amigos fica visível no perfil assim que o mercado fecha — como no Cartola, para ninguém copiar o time antes da rodada.
        </p>
      </div>
    </div>
  )
}

function RelationButton({ rel, onAct }: { rel: Relation; onAct: (a: string) => void }) {
  const stop = (fn: () => void) => (e: React.MouseEvent) => {
    e.preventDefault()
    fn()
  }
  if (rel === 'friend') return <span className="rounded-lg bg-up/10 px-2.5 py-1.5 text-xs font-bold text-up">Amigo</span>
  if (rel === 'outgoing') return <span className="rounded-lg bg-white/5 px-2.5 py-1.5 text-xs font-bold text-dim">Enviado</span>
  if (rel === 'incoming')
    return (
      <button onClick={stop(() => onAct('accept'))} className="rounded-lg bg-up/15 px-2.5 py-1.5 text-xs font-bold text-up hover:bg-up/25">
        Aceitar
      </button>
    )
  return (
    <button onClick={stop(() => onAct('request'))} className="flex items-center gap-1 rounded-lg bg-brand/15 px-2.5 py-1.5 text-xs font-bold text-brand hover:bg-brand/25">
      <UserPlus className="size-3.5" /> Adicionar
    </button>
  )
}

// ---------------------------------------------------------------- comunidades
function CommunitiesTab({ data, live, meId, onAct }: { data: Social; live: boolean; meId: number; onAct: (b: Record<string, unknown>) => Promise<void> }) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        {data.communities.length ? (
          data.communities.map((c) => <CommunityCard key={c.id} c={c} live={live} meId={meId} friends={data.friends} onAct={onAct} />)
        ) : (
          <Section title="Suas comunidades">
            <Empty>Crie uma comunidade e mande o código para os amigos entrarem — ou entre com um código que recebeu.</Empty>
          </Section>
        )}
      </div>
      <div className="space-y-6">
        <Section title="Criar comunidade">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void onAct({ action: 'create', name }).then(() => setName(''))
            }}
            className="flex gap-2"
          >
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Ex.: Resenha do Mirage" className="min-w-0 flex-1 rounded-xl border border-line bg-ink-2 px-3 py-2.5 text-sm outline-none placeholder:text-dim focus:border-brand/50" />
            <Button type="submit" disabled={name.trim().length < 3} className="px-4 py-2.5">
              <Plus className="size-4" />
            </Button>
          </form>
        </Section>
        <Section title="Entrar com código">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void onAct({ action: 'join', code }).then(() => setCode(''))
            }}
            className="flex gap-2"
          >
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder="ABC123" className="min-w-0 flex-1 rounded-xl border border-line bg-ink-2 px-3 py-2.5 font-mono text-sm tracking-widest uppercase outline-none placeholder:text-dim focus:border-brand/50" />
            <Button type="submit" variant="outline" disabled={code.trim().length !== 6} className="px-4 py-2.5">
              Entrar
            </Button>
          </form>
        </Section>
      </div>
    </div>
  )
}

function CommunityCard({ c, live, meId, friends, onAct }: { c: Community; live: boolean; meId: number; friends: SocialUser[]; onAct: (b: Record<string, unknown>) => Promise<void> }) {
  const [copied, setCopied] = useState(false)
  const owner = c.ownerId === meId
  const invitable = useMemo(() => friends.filter((f) => !c.members.some((m) => m.userId === f.userId)), [friends, c.members])
  const [pick, setPick] = useState('')

  return (
    <section className="overflow-hidden rounded-3xl border border-line bg-panel">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
        <div className="grid size-10 place-items-center rounded-xl bg-brand/15 text-brand">
          <Users className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-lg font-extrabold">{c.name}</div>
          <div className="text-xs text-dim">
            {c.members.length} {c.members.length === 1 ? 'técnico' : 'técnicos'} {owner && '· você criou'}
          </div>
        </div>
        <button
          onClick={() => {
            void navigator.clipboard?.writeText(c.code)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
          className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 font-mono text-sm font-bold tracking-widest hover:border-white/25"
          title="Copiar código de convite"
        >
          {c.code} {copied ? <Check className="size-4 text-up" /> : <Copy className="size-4 text-dim" />}
        </button>
        <button
          onClick={() => onAct({ action: 'leave', id: c.id })}
          className="rounded-xl p-2 text-dim hover:bg-white/5 hover:text-down"
          title={owner ? 'Apagar comunidade' : 'Sair da comunidade'}
          aria-label={owner ? 'Apagar comunidade' : 'Sair da comunidade'}
        >
          <LogOut className="size-4" />
        </button>
      </div>
      <div className="divide-y divide-line">
        {c.members.map((u, i) => (
          <UserLine key={u.userId} u={u} live={live} pos={i + 1} href={`/app/perfil/${u.userId}`} flat me={u.userId === meId} />
        ))}
      </div>
      {!!invitable.length && (
        <div className="flex gap-2 border-t border-line px-5 py-3">
          <select value={pick} onChange={(e) => setPick(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-line bg-ink-2 px-3 py-2 text-sm outline-none">
            <option value="">Adicionar um amigo…</option>
            {invitable.map((f) => (
              <option key={f.userId} value={f.userId}>
                {f.club} ({f.name})
              </option>
            ))}
          </select>
          <Button
            variant="ghost"
            disabled={!pick}
            className="px-4 py-2"
            onClick={() => void onAct({ action: 'invite', id: c.id, code: pick }).then(() => setPick(''))}
          >
            <UserPlus className="size-4" />
          </Button>
        </div>
      )}
    </section>
  )
}

// ---------------------------------------------------------------- peças
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-xs font-bold tracking-widest text-dim uppercase">{title}</h2>
      <div className="space-y-2">{children}</div>
    </section>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-dim">{children}</div>
}

function UserLine({
  u,
  live,
  pos,
  href,
  children,
  compact,
  flat,
  me,
}: {
  u: SocialUser
  live: boolean
  pos?: number
  href?: string
  children?: ReactNode
  compact?: boolean
  flat?: boolean
  me?: boolean
}) {
  const body = (
    <div
      className={clsx(
        'flex items-center gap-3',
        flat ? 'px-5 py-3' : 'rounded-2xl border border-line bg-panel p-3',
        href && 'transition hover:bg-panel-2',
        me && 'bg-brand/8',
      )}
    >
      {pos !== undefined && (
        <span className={clsx('w-6 text-center font-display text-sm font-black', pos <= 3 ? 'text-brand' : 'text-dim')}>{pos === 1 ? <Crown className="mx-auto size-4" /> : pos}</span>
      )}
      <div className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-white/15 to-white/5 font-display text-xs font-black">{u.club.slice(0, 2).toUpperCase()}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-bold">
          {u.club} {me && <span className="ml-1 rounded bg-brand px-1.5 text-[10px] font-black text-ink">VOCÊ</span>}
        </div>
        <div className="flex items-center gap-1 truncate text-xs text-dim">
          {u.bot && <Bot className="size-3" aria-label="bot" />}
          {u.name}
          {!compact && u.lastPts !== null && <span>· última {fmt(u.lastPts)}</span>}
        </div>
      </div>
      {!compact && (
        <div className="text-right">
          {live && <div className="tabular font-mono text-xs text-up">+{fmt(u.partial)}</div>}
          <div className="tabular font-display font-extrabold">{fmt(u.total + u.partial)}</div>
        </div>
      )}
      {children && <div className="flex items-center gap-1">{children}</div>}
    </div>
  )
  return href ? (
    <Link href={href} className="block">
      {body}
    </Link>
  ) : (
    body
  )
}
