'use client'

import { useEffect, useState } from 'react'
import clsx from 'clsx'
import { CalendarClock, Database, Radio } from 'lucide-react'
import type { EsportsFeed, EsportsMatch } from '../../data/types'
import { Reveal, SplitText } from '../../components/bits'
import { LiveDot } from '../../components/ui'

const when = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' })

function Crest({ src, name }: { src: string | null; name: string }) {
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/95 p-1.5 ring-1 ring-black/10">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} loading="lazy" className="size-full object-contain" />
      ) : (
        <span className="font-display text-[10px] font-black text-ink">{name.slice(0, 3).toUpperCase()}</span>
      )}
    </span>
  )
}

/** Partidas reais (PandaScore) — mostra de onde vêm os jogadores do mercado. */
export function Circuit() {
  const [feed, setFeed] = useState<EsportsFeed | null>(null)
  useEffect(() => {
    fetch('/api/esports')
      .then((r) => r.json())
      .then(setFeed)
      .catch(() => {})
  }, [])
  const list: EsportsMatch[] = feed ? [...feed.running, ...feed.upcoming].slice(0, 6) : []

  return (
    <section className="mx-auto max-w-6xl px-5 pt-28">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="mb-3 font-mono text-xs font-bold tracking-[0.3em] text-brand">DIRETO DO CIRCUITO</div>
          <SplitText as="h2" scroll text={'Os jogadores do mercado\njogam essas partidas.'} className="font-display text-4xl font-black tracking-tight md:text-5xl" />
        </div>
        <div className="flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1.5 text-xs text-muted">
          <Database className="size-3.5 text-brand" />
          {feed?.source === 'pandascore' ? 'Dados reais via PandaScore' : 'Calendário de demonstração'}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {!feed &&
          Array.from({ length: 3 }, (_, i) => <div key={i} className="h-32 animate-pulse rounded-3xl bg-panel" />)}
        {list.map((m, i) => (
          <Reveal key={m.id} delay={i * 0.05}>
            <div className={clsx('rounded-3xl border bg-panel p-4', m.status === 'running' ? 'border-brand/40' : 'border-line')}>
              <div className="mb-3 flex items-center justify-between gap-2 text-[11px] font-bold text-dim">
                <span className="truncate uppercase">{m.league || m.tournament}</span>
                {m.status === 'running' ? (
                  <span className="flex shrink-0 items-center gap-1.5 text-brand">
                    <LiveDot /> <Radio className="size-3" /> AO VIVO
                  </span>
                ) : (
                  <span className="flex shrink-0 items-center gap-1">
                    <CalendarClock className="size-3.5" /> {m.beginAt ? when.format(new Date(m.beginAt)) : 'a definir'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <Crest src={m.teams[0]?.logo ?? null} name={m.teams[0]?.acronym ?? m.teams[0]?.name ?? 'TBD'} />
                <div className="min-w-0 flex-1 text-sm font-bold">
                  <div className="truncate">{m.teams[0]?.name ?? 'A definir'}</div>
                  <div className="truncate text-muted">{m.teams[1]?.name ?? 'A definir'}</div>
                </div>
                <Crest src={m.teams[1]?.logo ?? null} name={m.teams[1]?.acronym ?? m.teams[1]?.name ?? 'TBD'} />
              </div>
              <div className="mt-3 font-mono text-[10px] text-dim">
                MD{m.bestOf} · {m.status === 'running' ? `${m.score[0]} : ${m.score[1]}` : m.serie || m.tournament}
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}
