'use client'

import { Fragment, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import clsx from 'clsx'
import { BadgeCheck, Crown, CalendarClock, CircleDot, TriangleAlert, ExternalLink, Info, ListChecks, Medal, RefreshCw, Swords, Trophy, Tv, Users } from 'lucide-react'
import type { EsportsFeed, EsportsMatch, EsportsTeam, EsportsTournament } from '../../data/types'
import { useGame } from '../../store/GameProvider'
import { LiveDot } from '../../components/ui'
import { fetchJson } from '../../lib/fetchJson'
import { dateTime, dayKey, dayLabel, hourOf, relativeTo } from '../../lib/when'
import { EsportsMatchSheet } from '../../components/ui/EsportsMatchSheet'

type Tab = 'running' | 'upcoming' | 'past' | 'tournaments'
const TABS: { id: Tab; label: string; icon: typeof Swords }[] = [
  { id: 'running', label: 'Ao vivo', icon: CircleDot },
  { id: 'upcoming', label: 'Próximas', icon: CalendarClock },
  { id: 'past', label: 'Resultados', icon: ListChecks },
  { id: 'tournaments', label: 'Campeonatos', icon: Trophy },
]

const dayFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })

function Logo({ src, name, size = 40 }: { src: string | null; name: string; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center overflow-hidden rounded-xl bg-white/95 ring-1 ring-black/10" style={{ width: size, height: size, padding: size * 0.12 }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} loading="lazy" className="size-full object-contain" />
      ) : (
        <span className="font-display text-[11px] font-black text-ink">{name.slice(0, 3).toUpperCase()}</span>
      )}
    </span>
  )
}

function TeamSide({ team, won, lost, right }: { team: EsportsTeam | null; won: boolean; lost?: boolean; right?: boolean }) {
  return (
    <div className={clsx('flex min-w-0 flex-1 items-center gap-3 transition', right && 'flex-row-reverse text-right', lost && 'opacity-45 grayscale')}>
      <span className={clsx('relative rounded-xl', won && 'ring-2 ring-up ring-offset-2 ring-offset-panel')}>
        <Logo src={team?.logo ?? null} name={team?.acronym ?? team?.name ?? 'TBD'} />
      </span>
      <div className="min-w-0">
        <div className={clsx('truncate font-bold', won ? 'text-up' : 'text-white')}>{team?.name ?? 'A definir'}</div>
        {won ? (
          <div className={clsx('flex items-center gap-1 text-[10px] font-black tracking-widest text-up', right && 'justify-end')}>
            <Crown className="size-3" /> VENCEDOR
          </div>
        ) : (
          <div className="text-xs text-dim">{team?.acronym ?? ''}</div>
        )}
      </div>
    </div>
  )
}

const usd = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

function MatchCard({ m, inRound, onOpen }: { m: EsportsMatch; inRound: boolean; onOpen: () => void }) {
  const running = m.status === 'running'
  const finished = m.status === 'finished'
  const winA = finished && m.winnerId != null && m.winnerId === m.teams[0]?.id
  const winB = finished && m.winnerId != null && m.winnerId === m.teams[1]?.id
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen())}
      title="Ver mapas e jogadores"
      className={clsx('cursor-pointer rounded-3xl border bg-panel p-4 transition hover:border-white/25 hover:bg-white/[0.03]', running ? 'border-brand/40' : inRound ? 'border-up/30' : 'border-line')}
    >
      <div className="mb-3 flex items-center justify-between gap-3 text-[11px] font-bold tracking-wider text-dim">
        <div className="flex min-w-0 items-center gap-2">
          {m.leagueLogo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={m.leagueLogo} alt="" className="size-5 rounded bg-white/90 object-contain p-0.5" />
          )}
          <span className="truncate uppercase">{[m.league, m.serie || m.tournament].filter(Boolean).join(' · ')}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {inRound && (
            <span className="flex items-center gap-1 rounded-full bg-up/15 px-2 py-0.5 text-up" title="Os elencos deste confronto estão no mercado desta rodada">
              <Users className="size-3" /> NA RODADA
            </span>
          )}
          {running ? (
            <span className="flex items-center gap-1.5 text-brand">
              <LiveDot /> AO VIVO
            </span>
          ) : finished ? (
            <span className="flex items-center gap-1.5">
              {m.verified === true && (
                <span className="flex items-center gap-1 text-up" title="Placar conferido em duas fontes">
                  <BadgeCheck className="size-3.5" /> CONFERIDO
                </span>
              )}
              {m.verified === false && (
                <span className="flex items-center gap-1 text-amber-400" title="As fontes divergem neste placar">
                  <TriangleAlert className="size-3.5" /> DIVERGENTE
                </span>
              )}
              FINAL
            </span>
          ) : (
            <span className="flex items-center gap-1 text-white/80">
              <CalendarClock className="size-3.5" /> {m.beginAt ? hourOf(m.beginAt) : 'a definir'}
              {relativeTo(m.beginAt) && <span className="text-dim">· {relativeTo(m.beginAt)}</span>}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <TeamSide team={m.teams[0]} won={winA} lost={finished && winB} />
        <div className={clsx('shrink-0 rounded-2xl px-3 py-1 text-center', finished && 'bg-white/5')}>
          {running || finished ? (
            <div className="font-display text-2xl font-black tabular">
              <span className={clsx(winA ? 'text-up' : finished ? 'text-white/40' : '')}>{m.score[0]}</span>
              <span className="mx-1.5 text-white/30">:</span>
              <span className={clsx(winB ? 'text-up' : finished ? 'text-white/40' : '')}>{m.score[1]}</span>
            </div>
          ) : (
            <div className="font-display text-2xl font-black">vs</div>
          )}
          <div className="font-mono text-[10px] text-dim">{finished ? `FINAL · MD${m.bestOf}` : `MD${m.bestOf}`}</div>
        </div>
        <TeamSide team={m.teams[1]} won={winB} lost={finished && winA} right />
      </div>
      {/* placar de rounds de cada mapa (DRAFT5, conferido com a PandaScore) */}
      {running && !!m.maps?.length && (
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {m.maps.map((x, i) => (
            <span
              key={i}
              className={clsx(
                'flex items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-[11px]',
                x.status === 'running' ? 'bg-brand/15 text-white' : x.status === 'finished' ? 'bg-white/5 text-muted' : 'bg-white/[0.03] text-dim',
              )}
            >
              {x.status === 'running' && <LiveDot />}
              <span className="font-sans font-bold">{x.name}</span>
              {x.status === 'not_started' ? 'a jogar' : (
                <span className="font-black tabular">
                  <span className={clsx(x.status === 'finished' && x.a > x.b && 'text-up')}>{x.a}</span>:<span className={clsx(x.status === 'finished' && x.b > x.a && 'text-up')}>{x.b}</span>
                </span>
              )}
            </span>
          ))}
          <span className="w-full text-center text-[10px] text-dim">rounds via DRAFT5 · atualizados a cada ~5 min</span>
        </div>
      )}
      {(
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-dim">
          <span className="flex min-w-0 items-center gap-1.5">
            <CalendarClock className="size-3.5 shrink-0" />
            <span className="shrink-0 font-semibold text-white/80">{dateTime(m.beginAt)}</span>
            {m.tournament && <span className="truncate">· {m.tournament}</span>}
          </span>
          {m.stream && (
            <a href={m.stream} onClick={(e) => e.stopPropagation()} target="_blank" rel="noreferrer noopener" className="flex shrink-0 items-center gap-1 font-semibold text-brand hover:underline">
              <Tv className="size-3.5" /> Assistir <ExternalLink className="size-3" />
            </a>
          )}
        </div>
      )}
    </motion.div>
  )
}

function TournamentCard({ t }: { t: EsportsTournament }) {
  return (
    <motion.div layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl border border-line bg-panel p-5">
      <div className="flex items-start gap-4">
        <Logo src={t.leagueLogo} name={t.league || t.name} size={52} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={clsx('rounded-md px-1.5 py-0.5 text-[10px] font-black uppercase', t.status === 'running' ? 'bg-brand text-ink' : 'bg-white/10 text-muted')}>
              {t.status === 'running' ? 'Em andamento' : 'Em breve'}
            </span>
            {t.tier && <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-muted">Tier {t.tier}</span>}
          </div>
          <h3 className="mt-2 truncate font-display text-lg font-black">{t.league}</h3>
          <div className="truncate text-sm text-muted">{[t.serie, t.name].filter(Boolean).join(' · ')}</div>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="flex items-center gap-2 text-muted">
          <CalendarClock className="size-4 text-dim" />
          {t.beginAt ? dayFmt.format(new Date(t.beginAt)) : '?'} — {t.endAt ? dayFmt.format(new Date(t.endAt)) : '?'}
        </div>
        <div className="flex items-center gap-2 text-muted">
          <Medal className="size-4 text-dim" />
          <span className={clsx('truncate', t.prizeUsd && 'font-bold text-white')} title={t.prizepool ?? undefined}>
            {t.prizeUsd ? `${/dollar/i.test(t.prizepool ?? '') ? '' : '≈ '}${usd.format(t.prizeUsd)}` : 'Premiação não informada'}
          </span>
        </div>
      </div>
      {t.teams.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {t.teams.slice(0, 16).map((x) => (
            <span key={x.id} title={x.name}>
              <Logo src={x.logo} name={x.acronym ?? x.name} size={30} />
            </span>
          ))}
          {t.teams.length > 16 && <span className="grid h-[30px] place-items-center px-2 text-xs text-dim">+{t.teams.length - 16}</span>}
        </div>
      )}
    </motion.div>
  )
}

/** agrupa as partidas por dia, mantendo a ordem da lista */
function groupByDay(list: EsportsMatch[]): [string, EsportsMatch[]][] {
  const groups = new Map<string, EsportsMatch[]>()
  for (const m of list) {
    const k = dayKey(m.beginAt)
    groups.set(k, [...(groups.get(k) ?? []), m])
  }
  return [...groups.entries()]
}

export default function Partidas() {
  const { state } = useGame()
  const [feed, setFeed] = useState<EsportsFeed | null>(null)
  const [tab, setTab] = useState<Tab>('upcoming')
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState<EsportsMatch | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const d = await fetchJson<EsportsFeed>('/api/esports')
      setFeed(d)
      setTab((t) => (t === 'upcoming' && d.running.length ? 'running' : t))
    } catch {
      // sem conexão: mantém a lista que já está na tela; a próxima atualização tenta de novo
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // ao vivo: placar de rounds atualizado a cada 30 s
    const t = setInterval(load, 30_000)
    return () => clearInterval(t)
  }, [])

  const inRound = useMemo(() => new Set(state.matches.map((m) => m.meta?.extId).filter(Boolean)), [state.matches])
  const counts = feed ? { running: feed.running.length, upcoming: feed.upcoming.length, past: feed.past.length, tournaments: feed.tournaments.length } : null

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-black tracking-tight md:text-4xl">Partidas & campeonatos</h1>
          <p className="mt-1 text-sm text-dim">Calendário do circuito de CS2 — os confrontos marcados como “na rodada” estão no seu mercado.</p>
        </div>
        <button onClick={load} disabled={loading} className="flex items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2 text-sm text-muted hover:text-white disabled:opacity-50">
          <RefreshCw className={clsx('size-4', loading && 'animate-spin')} /> Atualizar
        </button>
      </div>

      {feed?.stale && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-4 text-sm text-muted">
          <Info className="mt-0.5 size-4 shrink-0 text-amber-300" />
          <span>
            A PandaScore não respondeu agora. {feed.running.length + feed.upcoming.length + feed.past.length ? `Mostrando a última leitura real (${new Date(feed.fetchedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}).` : 'Tentando de novo em instantes.'}
          </span>
        </div>
      )}
      {feed?.source === 'demo' && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-line bg-panel p-4 text-sm text-muted">
          <Info className="mt-0.5 size-4 shrink-0 text-brand" />
          <span>
            Exibindo um calendário de <b className="text-white">demonstração</b> (PandaScore indisponível ou sem token). Para fotos dos jogadores e campeonatos completos, adicione um token gratuito da PandaScore em{' '}
            <code className="rounded bg-white/10 px-1 font-mono text-xs">PANDASCORE_TOKEN</code> no arquivo <code className="rounded bg-white/10 px-1 font-mono text-xs">.env.local</code>.
          </span>
        </div>
      )}

      <div className="scrollbar-none mb-5 flex gap-2 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={clsx('relative flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition', tab === t.id ? 'text-ink' : 'bg-panel-2 text-muted hover:text-white')}
          >
            {tab === t.id && <motion.span layoutId="esports-tab" className="absolute inset-0 rounded-full bg-brand" />}
            <t.icon className="relative size-4" />
            <span className="relative">{t.label}</span>
            {counts && <span className={clsx('relative rounded-full px-1.5 text-[10px]', tab === t.id ? 'bg-ink/20' : 'bg-white/10')}>{counts[t.id]}</span>}
          </button>
        ))}
      </div>

      {!feed ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-3xl bg-panel" />
          ))}
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-3 md:grid-cols-2">
            {tab === 'tournaments'
              ? feed.tournaments.map((t) => <TournamentCard key={t.id} t={t} />)
              : groupByDay(feed[tab]).map(([key, list]) => (
                  <Fragment key={key}>
                    <h2 className="col-span-full mt-2 flex items-center gap-2 text-sm font-bold text-white first:mt-0">
                      <CalendarClock className="size-4 text-brand" />
                      {list[0].beginAt ? dayLabel(list[0].beginAt, true) : 'Data a definir'}
                      <span className="font-normal text-dim">· {list.length} {list.length === 1 ? 'partida' : 'partidas'}</span>
                    </h2>
                    {list.map((m) => (
                      <MatchCard key={m.id} m={m} inRound={typeof m.id === 'number' && inRound.has(m.id)} onOpen={() => setOpen(m)} />
                    ))}
                  </Fragment>
                ))}
            {(tab === 'tournaments' ? feed.tournaments : feed[tab]).length === 0 && (
              <div className="col-span-full flex flex-col items-center gap-2 rounded-3xl border border-dashed border-line py-16 text-dim">
                <Swords className="size-6" />
                Nada por aqui agora.
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      )}
      <EsportsMatchSheet match={open} onClose={() => setOpen(null)} />
    </div>
  )
}
