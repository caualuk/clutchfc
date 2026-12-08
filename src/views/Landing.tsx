'use client'

import { useMemo, useRef } from 'react'
import Link from 'next/link'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { Float } from '@react-three/drei'
import { ArrowRight, GraduationCap } from 'lucide-react'
import { TEAMS } from '../data/game'
import { fmt } from '../store/GameProvider'
import { CountUp, Magnet, Marquee, ShinyText, SplitText } from '../components/bits'
import { Button, LiveDot, Logo, TeamBadge } from '../components/ui'
import { Stage } from '../three/Stage'
import { Arena } from '../three/Arena'
import { C4, Coin, Trophy } from '../three/models'
import { DEMO_FORMATION, getDemoLineup, useDemoLive } from './landing/demo'
import { useCatalog } from '../store/CatalogProvider'
import { Tutorial } from './landing/Tutorial'
import { Faq, Quiz, RolesGlossary, ScoreLab } from './landing/Learn'
import { Circuit } from './landing/Circuit'

gsap.registerPlugin(ScrollTrigger)

export default function Landing() {
  const root = useRef<HTMLDivElement>(null)
  const { version } = useCatalog()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const DEMO_LINEUP = useMemo(() => getDemoLineup(), [version])
  const demoIds = Object.values(DEMO_LINEUP)
  const demoCaptain = DEMO_LINEUP.s2
  const { points, pulses, total } = useDemoLive(demoIds, true, demoCaptain)

  useGSAP(
    () => {
      const glow = root.current!.querySelector('[data-glow]')
      const move = (e: MouseEvent) => gsap.to(glow, { x: e.clientX - 400, y: e.clientY - 400, duration: 1.2, ease: 'power3.out' })
      window.addEventListener('mousemove', move)

      gsap.from('[data-hero-scene]', { y: 60, opacity: 0, scale: 0.94, duration: 1.4, ease: 'expo.out', delay: 0.2 })
      gsap.to('[data-hero-scene]', { yPercent: -8, ease: 'none', scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom top', scrub: true } })
      gsap.from('[data-hero-fade]', { opacity: 0, y: 20, stagger: 0.1, duration: 1, delay: 0.6, ease: 'power3.out' })
      gsap.fromTo(
        '[data-cta-word]',
        { scale: 0.7, opacity: 0.2 },
        { scale: 1, opacity: 1, ease: 'none', scrollTrigger: { trigger: '[data-cta]', start: 'top bottom', end: 'center center', scrub: true } },
      )
      return () => window.removeEventListener('mousemove', move)
    },
    { scope: root },
  )

  return (
    <div ref={root} className="relative overflow-x-clip">
      {/* NAV */}
      <header className="fixed inset-x-0 top-0 z-50 px-3">
        <div className="mx-auto mt-3 flex max-w-6xl items-center justify-between rounded-2xl border border-white/8 bg-ink/60 px-4 py-2.5 backdrop-blur-xl md:px-5">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm text-muted md:flex">
            <a href="#aprenda" className="transition hover:text-white">Aprenda</a>
            <a href="#funcoes" className="transition hover:text-white">Funções</a>
            <a href="#simulador" className="transition hover:text-white">Simulador</a>
            <a href="#faq" className="transition hover:text-white">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="rounded-xl px-3 py-2 text-sm font-semibold text-muted transition hover:text-white">
              Entrar
            </Link>
            <Link href="/cadastro">
              <Button className="py-2">Criar meu time</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section data-hero className="grid-bg relative min-h-[100dvh] pt-28 pb-16">
        <div data-glow className="pointer-events-none absolute top-0 left-0 size-[800px] rounded-full bg-[radial-gradient(circle,rgba(255,106,19,0.22),transparent_60%)] blur-2xl" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink to-transparent" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-5 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <div data-hero-fade className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold">
              <LiveDot /> <ShinyText>Rodada 1 ao vivo · Major Season</ShinyText>
            </div>
            <SplitText text={'Escale seu five.\nPontue a cada\nround.'} className="font-display text-[clamp(2.4rem,4.3vw,4.2rem)] leading-[0.95] font-black tracking-[-0.04em]" />
            <p data-hero-fade className="mt-7 max-w-lg text-lg leading-relaxed text-muted">
              O fantasy game de Counter-Strike 2. Monte seu time com IGL, AWPer, Entry, Lurker, Suporte e Coach — cada round, mapa e série
              que o time vence de verdade vira ponto.
            </p>
            <div data-hero-fade className="mt-9 flex flex-wrap items-center gap-3">
              <Magnet>
                <Link href="/cadastro">
                  <Button className="px-7 py-4 text-base">
                    Montar meu time <ArrowRight className="size-4" />
                  </Button>
                </Link>
              </Magnet>
              <a href="#aprenda">
                <Button variant="outline" className="px-6 py-4 text-base">
                  <GraduationCap className="size-4" /> Aprender em 2 min
                </Button>
              </a>
            </div>
            <div data-hero-fade className="mt-12 flex gap-10">
              {[
                { v: 128, s: 'K', l: 'técnicos' },
                { v: 2.4, s: 'M', l: 'kills pontuadas', d: 1 },
                { v: 48, s: '', l: 'pros no mercado' },
              ].map((x) => (
                <div key={x.l}>
                  <div className="font-display text-2xl font-extrabold">
                    <CountUp to={x.v} decimals={x.d ?? 0} suffix={x.s} />
                  </div>
                  <div className="text-xs text-dim">{x.l}</div>
                </div>
              ))}
            </div>
          </div>

          <div data-hero-scene className="relative">
            <div className="absolute inset-10 rounded-full bg-brand/20 blur-3xl" />
            <Stage className="h-[520px] md:h-[640px]" camera={[0, 15.5, 11]} lookAt={[0, 0, 0.3]} parallax={1.4}>
              <Arena formation={DEMO_FORMATION} lineup={DEMO_LINEUP} captainId={demoCaptain} points={points} pulses={pulses} live />
              <Float speed={2} floatIntensity={1.2} rotationIntensity={0.4}>
                <Coin position={[3.4, 2.4, -4.2]} scale={0.7} />
              </Float>
            </Stage>
            <div className="pointer-events-none absolute top-6 left-4 rounded-2xl border border-white/10 bg-black/50 px-4 py-3 backdrop-blur-md">
              <div className="text-[10px] font-bold tracking-widest text-dim">PARCIAL</div>
              <div className="font-display text-3xl font-black text-up tabular">{fmt(total)}</div>
            </div>
            <div className="pointer-events-none absolute top-7 right-4 flex items-center gap-2 rounded-full bg-brand/20 px-3 py-1.5 text-xs font-bold text-brand backdrop-blur">
              <LiveDot /> AO VIVO
            </div>
          </div>
        </div>
      </section>

      {/* MARQUEE */}
      <section className="border-y border-line bg-ink-2 py-6">
        <Marquee duration={35}>
          {TEAMS.slice(0, 24).map((t) => (
            <div key={t.id} className="flex items-center gap-3 text-lg font-bold whitespace-nowrap text-white/70">
              <TeamBadge team={t} size={28} /> {t.name}
            </div>
          ))}
        </Marquee>
      </section>

      <Tutorial />
      <RolesGlossary />
      <Circuit />
      <ScoreLab />
      <Quiz />
      <Faq />

      {/* CTA */}
      <section data-cta className="relative overflow-hidden border-t border-line py-32 text-center">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,106,19,0.25),transparent_60%)]" />
        <Stage className="pointer-events-none absolute inset-0 opacity-70" camera={[0, 1.2, 6.5]} lookAt={[0, 0.6, 0]} parallax={1} fog={false}>
          <Float speed={1.5} rotationIntensity={0.6} floatIntensity={1}>
            <Trophy position={[-4.8, -0.4, -1]} scale={1.5} />
          </Float>
          <Float speed={2} rotationIntensity={1} floatIntensity={1.4}>
            <group rotation={[0.5, -0.7, 0.25]} position={[4.4, 1.1, -0.5]}>
              <C4 scale={1.8} />
            </group>
          </Float>
          <Float speed={2.5} floatIntensity={2}>
            <Coin position={[3.4, -1.3, 0.5]} scale={0.6} spin={2} />
          </Float>
        </Stage>
        <div data-cta-word className="relative font-display text-[clamp(3rem,13vw,11rem)] leading-none font-black tracking-[-0.05em]">
          CLUTCH<span className="text-brand">.</span>
        </div>
        <p className="relative mx-auto mt-6 max-w-md text-muted">Você já sabe como funciona. O mercado fecha antes do primeiro pistol round — seu five está pronto?</p>
        <div className="relative mt-10">
          <Magnet>
            <Link href="/cadastro">
              <Button className="px-9 py-4 text-base">
                Criar conta grátis <ArrowRight className="size-4" />
              </Button>
            </Link>
          </Magnet>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-dim md:flex-row">
          <Logo />
          <span>Projeto conceito · times e jogadores fictícios · não afiliado à Valve.</span>
        </div>
      </footer>
    </div>
  )
}
