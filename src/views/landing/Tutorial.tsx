'use client'

import { useMemo, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { AnimatePresence, motion } from 'motion/react'
import clsx from 'clsx'
import { Coins, Crown, MousePointerClick, Radio, TrendingDown, TrendingUp, Users } from 'lucide-react'
import { useCatalog } from '../../store/CatalogProvider'
import { FORMATIONS, playerById } from '../../data/game'
import { fmt } from '../../store/GameProvider'
import { SplitText } from '../../components/bits'
import { LiveDot } from '../../components/ui'
import { Stage } from '../../three/Stage'
import { Arena } from '../../three/Arena'
import { Coin } from '../../three/models'
import { demoLineupFor, demoVariation, useDemoLive } from './demo'

gsap.registerPlugin(ScrollTrigger)

const STEPS = [
  {
    icon: Users,
    k: 'Passo 1',
    t: 'Escolha uma formação',
    d: 'No CS2 cada jogador tem uma função. Sua formação define quantos de cada você escala: 5 jogadores + 1 coach, com CL$ 100 de orçamento.',
    try: 'Troque a formação e veja o time se reposicionar no mapa.',
  },
  {
    icon: Crown,
    k: 'Passo 2',
    t: 'Defina o capitão',
    d: 'O capitão pontua 1,5x — tudo que ele fizer vale mais. Normalmente é quem mais mata: AWPer ou Entry em boa fase.',
    try: 'Clique em um jogador no mapa para torná-lo capitão.',
  },
  {
    icon: Radio,
    k: 'Passo 3',
    t: 'Acompanhe ao vivo',
    d: 'O mercado fecha quando o primeiro jogo real começa. Cada round, half, mapa e série que o time vence na vida real vira ponto — e o capitão multiplica.',
    try: 'Observe os pontos subindo em cima de cada jogador.',
  },
  {
    icon: Coins,
    k: 'Passo 4',
    t: 'Valorize seu elenco',
    d: 'Ao fim da rodada, quem pontuou acima do mínimo valoriza e quem foi mal desvaloriza. Vender na alta aumenta seu patrimônio em CL$.',
    try: 'Veja quanto cada jogador subiu ou caiu de preço.',
  },
]

const CAMS: { cam: [number, number, number]; look: [number, number, number] }[] = [
  { cam: [0, 19, 6.5], look: [0, 0, 0.4] },
  { cam: [0, 11, 11], look: [0, 0.5, -1.2] },
  { cam: [-7, 11, 11.5], look: [0, 0, 0] },
  { cam: [6.5, 12, 12], look: [0, 0.5, 0] },
]

export function Tutorial() {
  const root = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState(0)
  const [formationId, setFormationId] = useState(FORMATIONS[0].id)
  const formation = FORMATIONS.find((f) => f.id === formationId)!
  const { version } = useCatalog()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const lineup = useMemo(() => demoLineupFor(formation), [formation, version])
  const ids = Object.values(lineup)
  const [captain, setCaptain] = useState<string | null>(null)
  const cap = captain && ids.includes(captain) ? captain : null
  const live = useDemoLive(ids, step === 2, cap ?? undefined)

  useGSAP(
    () => {
      gsap.utils.toArray<HTMLElement>('[data-step]').forEach((el, i) => {
        ScrollTrigger.create({
          trigger: el,
          start: 'top 55%',
          end: 'bottom 55%',
          onToggle: (self) => self.isActive && setStep(i),
        })
      })
    },
    { scope: root },
  )

  return (
    <section id="aprenda" ref={root} className="relative py-28">
      <div className="mx-auto max-w-6xl px-5">
        <div className="mb-3 font-mono text-xs font-bold tracking-[0.3em] text-brand">NOVO POR AQUI? APRENDA JOGANDO</div>
        <SplitText as="h2" scroll text={'Do zero à escalação\nem 4 passos.'} className="font-display text-4xl font-black tracking-tight md:text-6xl" />
        <p className="mt-5 max-w-xl text-lg text-muted">Role a página — o mapa ao lado muda a cada passo. Você pode mexer em tudo: é um tutorial interativo.</p>

        <div className="mt-16 grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          {/* passos */}
          <div className="order-2 lg:order-1">
            {STEPS.map((s, i) => (
              <div key={s.t} data-step className="flex min-h-[70vh] items-center py-10 lg:min-h-[85vh]">
                <div className={clsx('transition-all duration-500', step === i ? 'opacity-100' : 'opacity-30 lg:blur-[1px]')}>
                  <div className="mb-5 flex items-center gap-3">
                    <div className={clsx('grid size-12 place-items-center rounded-2xl transition', step === i ? 'bg-brand text-ink' : 'bg-white/5 text-muted')}>
                      <s.icon className="size-6" />
                    </div>
                    <span className="font-mono text-xs font-bold tracking-widest text-dim">{s.k.toUpperCase()} / 4</span>
                  </div>
                  <h3 className="font-display text-3xl font-black tracking-tight md:text-4xl">{s.t}</h3>
                  <p className="mt-4 max-w-md text-lg leading-relaxed text-muted">{s.d}</p>
                  <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-brand/30 bg-brand/8 px-4 py-3 text-sm">
                    <MousePointerClick className="size-4 shrink-0 text-brand" />
                    <span>
                      <b className="text-brand">Experimente:</b> {s.try}
                    </span>
                  </div>

                  {i === 0 && (
                    <div className="mt-6 flex flex-wrap gap-2">
                      {FORMATIONS.map((f) => (
                        <button
                          key={f.id}
                          onClick={() => setFormationId(f.id)}
                          className={clsx(
                            'rounded-xl border px-4 py-3 text-left transition',
                            f.id === formationId ? 'border-brand bg-brand/10' : 'border-line bg-panel hover:border-white/20',
                          )}
                        >
                          <div className="text-sm font-bold">{f.name}</div>
                          <div className="text-xs text-dim">{f.desc}</div>
                        </button>
                      ))}
                    </div>
                  )}
                  {i === 1 && (
                    <div className="mt-6 flex flex-wrap gap-2">
                      {ids
                        .filter((id) => playerById(id)!.role !== 'COACH')
                        .map((id) => (
                          <button
                            key={id}
                            onClick={() => setCaptain(id)}
                            className={clsx('rounded-full px-3 py-1.5 text-xs font-bold transition', cap === id ? 'bg-brand text-ink' : 'bg-panel-2 text-muted hover:text-white')}
                          >
                            {playerById(id)!.nick}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* cena 3D fixa */}
          <div className="order-1 lg:order-2">
            <div className="sticky top-24">
              <div className="relative overflow-hidden rounded-[32px] border border-white/10 bg-gradient-to-b from-[#0f1a16] to-ink">
                <Stage className="h-[58vh] min-h-[420px] lg:h-[74vh]" camera={CAMS[step].cam} lookAt={CAMS[step].look} parallax={0.6}>
                  <Arena
                    formation={formation}
                    lineup={lineup}
                    captainId={cap}
                    points={step >= 2 ? live.points : {}}
                    pulses={step === 2 ? live.pulses : {}}
                    live={step >= 2}
                    planted={step >= 2 ? 'A' : null}
                    onToken={step === 1 ? (id) => playerById(id)!.role !== 'COACH' && setCaptain(id) : undefined}
                    showPrice={
                      step === 3
                        ? (id) => {
                            const v = demoVariation(id)
                            return (
                              <span className={clsx('inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-[11px] font-bold whitespace-nowrap shadow-lg', v >= 0 ? 'bg-up text-ink' : 'bg-down text-white')}>
                                {v >= 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                                {v >= 0 ? '+' : '−'}CL$ {fmt(Math.abs(v))}
                              </span>
                            )
                          }
                        : undefined
                    }
                  />
                  {step === 3 && <Coin position={[0, 3.6, -3.5]} scale={0.8} spin={1.6} />}
                </Stage>

                {/* HUD */}
                <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4">
                  <div className="rounded-xl bg-black/50 px-3 py-2 backdrop-blur">
                    <div className="text-[10px] font-bold tracking-widest text-dim">{step >= 2 ? 'PARCIAL' : 'FORMAÇÃO'}</div>
                    <div className={clsx('font-display text-xl font-black', step >= 2 ? 'text-up' : 'text-white')}>{step >= 2 ? fmt(live.total) : formation.name}</div>
                  </div>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={step}
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex items-center gap-2 rounded-full bg-black/50 px-3 py-1.5 text-xs font-bold backdrop-blur"
                    >
                      {step === 2 && <LiveDot />}
                      {['Montando o time', cap ? `Capitão: ${playerById(cap)!.nick} · 1,5x` : 'Escolha o capitão', 'Ao vivo · round a round', 'Fim da rodada · valorização'][step]}
                    </motion.div>
                  </AnimatePresence>
                </div>
                <div className="absolute inset-x-0 bottom-0 flex gap-1.5 p-4">
                  {STEPS.map((_, i) => (
                    <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                      <motion.div className="h-full bg-brand" animate={{ width: i <= step ? '100%' : '0%' }} transition={{ duration: 0.5 }} />
                    </div>
                  ))}
                </div>
              </div>
              <p className="mt-3 text-center text-xs text-dim">Mova o mouse sobre a cena para mudar o ângulo</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
