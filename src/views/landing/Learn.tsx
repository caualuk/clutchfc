'use client'

/** Seções educativas da landing: funções, simulador de pontos, quiz e FAQ. */
import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import clsx from 'clsx'
import { Check, ChevronDown, ClipboardList, Crosshair, Eye, Flag, Footprints, Lightbulb, Minus, Plus, RotateCcw, Shield, X } from 'lucide-react'
import Link from 'next/link'
import { CAPTAIN_MULT, SCOUTS, type Role, type Scout } from '../../data/game'
import { signed } from '../../store/GameProvider'
import { CountUp, Reveal, SplitText, SpotlightCard } from '../../components/bits'
import { Button } from '../../components/ui'
import { Stage } from '../../three/Stage'
import { Coin, Trophy } from '../../three/models'

// ------------------------------------------------------------------ Funções
const ROLES: { role: Role; icon: typeof Crosshair; name: string; what: string; scores: string; tip: string }[] = [
  { role: 'AWP', icon: Crosshair, name: 'AWPer', what: 'Usa o rifle de precisão (AWP). Segura ângulos longos e abre rounds com um tiro.', scores: 'Resultado real do time', tip: 'Peça cara dos times favoritos.' },
  { role: 'ENTRY', icon: Footprints, name: 'Entry', what: 'É o primeiro a entrar no bomb site. Troca a vida pela informação e pelo espaço.', scores: 'Resultado real do time', tip: 'Escolha entries de times que vencem muitos rounds.' },
  { role: 'LURKER', icon: Eye, name: 'Lurker', what: 'Joga sozinho do outro lado do mapa, pega rotações e flancos.', scores: 'Resultado real do time', tip: 'Ótimo em times que vencem muitos rounds.' },
  { role: 'IGL', icon: Flag, name: 'IGL', what: 'O "capitão" de verdade: chama as táticas do time durante a partida.', scores: 'Resultado real do time', tip: 'Costuma ser barato: bom para fechar o orçamento.' },
  { role: 'SUPORTE', icon: Shield, name: 'Suporte', what: 'Joga granadas (smoke, flash, molotov) para abrir espaço aos companheiros.', scores: 'Resultado real do time', tip: 'Bom custo-benefício para fechar o orçamento.' },
  { role: 'COACH', icon: ClipboardList, name: 'Coach', what: 'O técnico. Não joga, mas prepara e ajusta o time.', scores: 'Resultado real do time', tip: 'Escolha o coach do time favorito (menor odd).' },
]

export function RolesGlossary() {
  return (
    <section id="funcoes" className="mx-auto max-w-6xl px-5 py-28">
      <div className="mb-3 font-mono text-xs font-bold tracking-[0.3em] text-brand">GLOSSÁRIO</div>
      <SplitText as="h2" scroll text={'Conheça as funções\nantes de escalar.'} className="font-display text-4xl font-black tracking-tight md:text-6xl" />
      <p className="mt-5 max-w-xl text-lg text-muted">Cada função pontua de um jeito. Entender isso é metade do caminho para montar um bom five.</p>
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ROLES.map((r, i) => (
          <Reveal key={r.role} delay={i * 0.05}>
            <SpotlightCard className="h-full p-6">
              <div className="flex items-center justify-between">
                <div className="grid size-11 place-items-center rounded-xl bg-brand/15 text-brand">
                  <r.icon className="size-5" />
                </div>
                <span className="font-mono text-[11px] font-bold tracking-widest text-dim">{r.role === 'COACH' ? 'TEC' : r.role}</span>
              </div>
              <h3 className="mt-5 font-display text-2xl font-black">{r.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{r.what}</p>
              <div className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
                <div className="flex gap-2">
                  <span className="text-dim">Pontua com</span>
                  <span className="font-semibold text-up">{r.scores}</span>
                </div>
                <div className="flex gap-2">
                  <span className="text-dim">Dica</span>
                  <span className="font-semibold">{r.tip}</span>
                </div>
              </div>
            </SpotlightCard>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

// ------------------------------------------------------------------ Simulador de pontos
// a pontuação vem do resultado real do time: todo jogador (e o coach) recebe os scouts do próprio time
const PLAYER_SCOUTS: Scout[] = ['RW', 'RL', 'HW', 'MW', 'ML', 'SW', 'ZB']
const COACH_SCOUTS: Scout[] = PLAYER_SCOUTS
const PRESETS: { name: string; coach?: boolean; counts: Partial<Record<Scout, number>> }[] = [
  { name: 'Vitória 2–0 (13–7, 13–10)', counts: { RW: 26, RL: 17, HW: 3, MW: 2, SW: 1 } },
  { name: 'Derrota apertada 1–2', counts: { RW: 32, RL: 37, HW: 2, MW: 1, ML: 2 } },
  { name: 'Zebra no MD1 (13–9)', counts: { RW: 13, RL: 9, HW: 1, MW: 1, SW: 1, ZB: 1 } },
  { name: 'MD1 perdido (8–13)', counts: { RW: 8, RL: 13, ML: 1 } },
]

export function ScoreLab() {
  const [coach, setCoach] = useState(false)
  const [captain, setCaptain] = useState(true)
  const [counts, setCounts] = useState<Partial<Record<Scout, number>>>(PRESETS[0].counts)
  const list = coach ? COACH_SCOUTS : PLAYER_SCOUTS
  const base = useMemo(() => list.reduce((s, k) => s + (counts[k] ?? 0) * SCOUTS[k].pts, 0), [counts, list])
  const total = coach ? base : base * (captain ? CAPTAIN_MULT : 1)

  const bump = (k: Scout, d: number) => setCounts((c) => ({ ...c, [k]: Math.max(0, (c[k] ?? 0) + d) }))

  return (
    <section id="simulador" className="border-y border-line bg-ink-2 py-28">
      <div className="mx-auto max-w-6xl px-5">
        <div className="mb-3 font-mono text-xs font-bold tracking-[0.3em] text-brand">SIMULADOR DE PONTOS</div>
        <SplitText as="h2" scroll text={'Monte uma partida e veja\nquanto ela vale.'} className="font-display text-4xl font-black tracking-tight md:text-6xl" />
        <p className="mt-5 max-w-xl text-lg text-muted">
          A pontuação vem do <b className="text-white">resultado real</b> do time do jogador: rounds, halves, mapas e a série. Ligue o capitão e entenda de onde vem cada ponto. Comece por um exemplo pronto:
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.name}
              onClick={() => {
                setCoach(!!p.coach)
                setCounts(p.counts)
              }}
              className="rounded-full border border-line bg-panel px-4 py-2 text-sm font-semibold text-muted transition hover:border-brand hover:text-white"
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-3xl border border-line bg-panel p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex rounded-xl bg-panel-2 p-1 text-sm font-bold">
                {[
                  ['Jogador', false],
                  ['Coach', true],
                ].map(([l, v]) => (
                  <button
                    key={String(l)}
                    onClick={() => {
                      setCoach(v as boolean)
                      setCounts(PRESETS[0].counts)
                    }}
                    className={clsx('rounded-lg px-4 py-1.5 transition', coach === v ? 'bg-brand text-ink' : 'text-dim hover:text-white')}
                  >
                    {String(l)}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                {!coach && (
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
                    <span className={clsx('relative h-6 w-11 rounded-full transition', captain ? 'bg-brand' : 'bg-white/10')} onClick={() => setCaptain((c) => !c)}>
                      <motion.span layout className={clsx('absolute top-1 size-4 rounded-full bg-white', captain ? 'right-1' : 'left-1')} />
                    </span>
                    Capitão (1,5x)
                  </label>
                )}
                <button onClick={() => setCounts({})} className="flex items-center gap-1 text-xs text-dim hover:text-white">
                  <RotateCcw className="size-3.5" /> zerar
                </button>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {list.map((k) => {
                const n = counts[k] ?? 0
                return (
                  <div key={k} className={clsx('flex items-center gap-3 rounded-2xl border p-3 transition', n ? 'border-white/15 bg-panel-2' : 'border-line')}>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold">{SCOUTS[k].label}</div>
                      <div className={clsx('font-mono text-xs', SCOUTS[k].pts > 0 ? 'text-up' : 'text-down')}>{signed(SCOUTS[k].pts)} cada</div>
                    </div>
                    <button onClick={() => bump(k, -1)} className="grid size-8 place-items-center rounded-lg bg-white/5 hover:bg-white/10" aria-label={`menos ${SCOUTS[k].label}`}>
                      <Minus className="size-4" />
                    </button>
                    <span className="w-7 text-center font-display text-lg font-black tabular">{n}</span>
                    <button onClick={() => bump(k, 1)} className="grid size-8 place-items-center rounded-lg bg-brand/20 text-brand hover:bg-brand/30" aria-label={`mais ${SCOUTS[k].label}`}>
                      <Plus className="size-4" />
                    </button>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-[#1b0f07] to-panel p-6">
            <Stage className="pointer-events-none absolute -top-2 -right-2 h-40 w-40" camera={[0, 0.4, 4.6]} lookAt={[0, 0, 0]} parallax={0.3} fog={false}>
              <Coin scale={1.1} spin={0.6 + Math.min(4, Math.abs(total) / 15)} />
            </Stage>
            <div className="relative">
              <div className="text-xs font-bold tracking-widest text-dim">PONTUAÇÃO DA PARTIDA</div>
              <div className={clsx('mt-2 font-display text-6xl font-black', total >= 0 ? 'text-up' : 'text-down')}>
                <CountUp to={total} decimals={2} duration={0.5} />
              </div>
              <div className="mt-6 space-y-1.5 text-sm">
                {list
                  .filter((k) => counts[k])
                  .map((k) => (
                    <div key={k} className="flex justify-between gap-4 border-b border-line/60 pb-1.5">
                      <span className="text-muted">
                        {counts[k]} × {SCOUTS[k].label} <span className="text-dim">({signed(SCOUTS[k].pts)})</span>
                      </span>
                      <span className={clsx('font-mono font-bold', SCOUTS[k].pts > 0 ? 'text-up' : 'text-down')}>{signed((counts[k] ?? 0) * SCOUTS[k].pts)}</span>
                    </div>
                  ))}
                {!coach && captain && (
                  <div className="flex justify-between pt-1">
                    <span className="text-brand">Capitão × 1,5</span>
                    <span className="font-mono font-bold text-brand">{signed(base * 0.5)}</span>
                  </div>
                )}
                {!list.some((k) => counts[k]) && <p className="text-dim">Adicione lances ao lado para ver o cálculo.</p>}
              </div>
              <p className="mt-6 flex gap-2 rounded-xl bg-white/5 p-3 text-xs leading-relaxed text-muted">
                <Lightbulb className="size-4 shrink-0 text-brand" />
                <span>Um jogador precisa passar da <b className="text-white">pontuação mínima</b> (≈ 85% da média dele) para valorizar no fim da rodada.</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

// ------------------------------------------------------------------ Quiz
const QUIZ = [
  { q: 'Quanto vale o que o seu capitão faz?', opts: ['O mesmo que os outros', '1,5x', '2x'], a: 1, why: 'Todos os pontos do capitão são multiplicados por 1,5.' },
  { q: 'O time do seu jogador venceu um MD1 por 13 a 9 (sem zebra) e levou um half. Quanto ele fez?', opts: ['10,00', '11,00', '13,00'], a: 1, why: '13 rounds (+3,9) − 9 rounds perdidos (−0,9) + half (+1) + mapa (+3) + série (+4) = 11,00.' },
  { q: 'Quando um jogador valoriza?', opts: ['Sempre que joga', 'Quando o time vence', 'Quando passa da pontuação mínima'], a: 2, why: 'O preço sobe se ele pontuar acima do mínimo para valorizar.' },
  { q: 'De onde vêm os pontos?', opts: ['De uma simulação', 'Do resultado real da partida', 'Das odds'], a: 1, why: 'Mapas e séries vêm do placar real (PandaScore); rounds e halves contam quando a fonte informa.' },
]

export function Quiz() {
  const [i, setI] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const done = i >= QUIZ.length
  const q = QUIZ[Math.min(i, QUIZ.length - 1)]

  return (
    <section id="quiz" className="mx-auto max-w-6xl px-5 py-28">
      <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <div className="mb-3 font-mono text-xs font-bold tracking-[0.3em] text-brand">TESTE RÁPIDO</div>
          <SplitText as="h2" scroll text={'Pronto pra\nprimeira rodada?'} className="font-display text-4xl font-black tracking-tight md:text-6xl" />
          <p className="mt-5 max-w-md text-lg text-muted">4 perguntas, 30 segundos. Se acertar tudo, você já sabe mais que metade da liga.</p>
          <Stage className="mt-6 hidden h-64 lg:block" camera={[0, 1.6, 4.2]} lookAt={[0, 0.7, 0]} parallax={0.5} fog={false}>
            <Trophy position={[0, 0, 0]} scale={1.6} color={done && score === QUIZ.length ? '#ffb36b' : '#a1a1aa'} />
          </Stage>
        </div>

        <div className="rounded-3xl border border-line bg-panel p-6 md:p-8">
          <div className="mb-6 flex gap-1.5">
            {QUIZ.map((_, k) => (
              <div key={k} className={clsx('h-1.5 flex-1 rounded-full transition', k < i ? 'bg-brand' : k === i ? 'bg-white/30' : 'bg-white/8')} />
            ))}
          </div>
          <AnimatePresence mode="wait">
            {!done ? (
              <motion.div key={i} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <div className="font-mono text-xs text-dim">
                  PERGUNTA {i + 1}/{QUIZ.length}
                </div>
                <h3 className="mt-2 font-display text-2xl font-black">{q.q}</h3>
                <div className="mt-6 space-y-2">
                  {q.opts.map((o, k) => {
                    const state = pick === null ? 'idle' : k === q.a ? 'right' : k === pick ? 'wrong' : 'idle'
                    return (
                      <button
                        key={o}
                        disabled={pick !== null}
                        onClick={() => {
                          setPick(k)
                          if (k === q.a) setScore((s) => s + 1)
                        }}
                        className={clsx(
                          'flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left font-semibold transition',
                          state === 'right' && 'border-up bg-up/10 text-up',
                          state === 'wrong' && 'border-down bg-down/10 text-down',
                          state === 'idle' && 'border-line hover:border-white/25 hover:bg-white/5',
                        )}
                      >
                        {o}
                        {state === 'right' && <Check className="size-5" />}
                        {state === 'wrong' && <X className="size-5" />}
                      </button>
                    )
                  })}
                </div>
                <AnimatePresence>
                  {pick !== null && (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm text-muted">{q.why}</p>
                      <Button
                        onClick={() => {
                          setPick(null)
                          setI((n) => n + 1)
                        }}
                      >
                        {i === QUIZ.length - 1 ? 'Ver resultado' : 'Próxima'}
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ) : (
              <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
                <div className="font-display text-6xl font-black text-brand">
                  {score}/{QUIZ.length}
                </div>
                <p className="mt-3 text-lg">{score === QUIZ.length ? 'Perfeito! Você está pronto para escalar.' : score >= 2 ? 'Quase lá — revise o simulador e escale.' : 'Dê mais uma olhada no tutorial acima.'}</p>
                <div className="mt-6 flex justify-center gap-3">
                  <Link href="/cadastro">
                    <Button>Criar meu time</Button>
                  </Link>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setI(0)
                      setScore(0)
                    }}
                  >
                    Refazer
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}

// ------------------------------------------------------------------ FAQ
const FAQ = [
  { q: 'Preciso pagar alguma coisa?', a: 'Não. O CL$ é uma moeda virtual do jogo — você começa com CL$ 100 e ela só serve para escalar.' },
  { q: 'Quando o mercado fecha?', a: 'Antes do primeiro pistol round da rodada. Depois disso sua escalação fica travada até os mapas terminarem.' },
  { q: 'O que é a "odd" que aparece no mercado?', a: 'É a chance de vitória do time do jogador naquela partida. Odd baixa = favorito = mais rounds vencidos para coach e jogadores.' },
  { q: 'Posso trocar de formação?', a: 'Sim, enquanto o mercado estiver aberto. Jogadores que encaixam na nova formação são mantidos; os outros são vendidos pelo preço atual.' },
  { q: 'Os jogadores e partidas são reais?', a: 'Neste protótipo os times e jogadores são fictícios e as partidas são simuladas. A estrutura está pronta para receber dados reais.' },
]

export function Faq() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="faq" className="mx-auto max-w-3xl px-5 pb-28">
      <div className="mb-3 text-center font-mono text-xs font-bold tracking-[0.3em] text-brand">DÚVIDAS FREQUENTES</div>
      <h2 className="text-center font-display text-4xl font-black tracking-tight">Ainda ficou dúvida?</h2>
      <div className="mt-10 space-y-2">
        {FAQ.map((f, i) => (
          <div key={f.q} className="overflow-hidden rounded-2xl border border-line bg-panel">
            <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold">
              {f.q}
              <ChevronDown className={clsx('size-5 shrink-0 text-dim transition', open === i && 'rotate-180 text-brand')} />
            </button>
            <AnimatePresence initial={false}>
              {open === i && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                  <p className="px-5 pb-5 text-muted">{f.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </section>
  )
}

