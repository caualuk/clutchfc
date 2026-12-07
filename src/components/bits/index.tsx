'use client'

/**
 * Componentes no estilo React Bits (reactbits.dev), reescritos para este projeto
 * com GSAP + Motion: SplitText, CountUp, ShinyText, SpotlightCard, Marquee, Magnet, BlurReveal.
 */
import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { animate, motion, useInView, useMotionValue, useSpring } from 'motion/react'
import clsx from 'clsx'

// ---------------------------------------------------------------- SplitText
export function SplitText({
  text,
  as: Tag = 'h1',
  className,
  delay = 0,
  stagger = 0.035,
  scroll = false,
}: {
  text: string
  as?: ElementType
  className?: string
  delay?: number
  stagger?: number
  scroll?: boolean
}) {
  const ref = useRef<HTMLElement>(null)
  useGSAP(
    () => {
      const chars = ref.current!.querySelectorAll('[data-char]')
      gsap.from(chars, {
        yPercent: 110,
        rotate: 6,
        opacity: 0,
        duration: 0.9,
        ease: 'expo.out',
        stagger,
        delay,
        scrollTrigger: scroll ? { trigger: ref.current, start: 'top 85%' } : undefined,
      })
    },
    { scope: ref },
  )
  const lines = text.split('\n')
  return (
    <Tag ref={ref} className={className} aria-label={text.replace(/\n/g, ' ')}>
      {lines.map((line, li) => (
        <span key={li} className="block overflow-hidden pb-[0.08em]" aria-hidden>
          {line.split(' ').map((word, wi) => (
            <span key={wi} className="inline-block whitespace-nowrap">
              {[...word].map((c, ci) => (
                <span key={ci} data-char className="inline-block will-change-transform">
                  {c}
                </span>
              ))}
              {wi < line.split(' ').length - 1 && <span className="inline-block">&nbsp;</span>}
            </span>
          ))}
        </span>
      ))}
    </Tag>
  )
}

// ---------------------------------------------------------------- CountUp
export function CountUp({
  to,
  from = 0,
  decimals = 0,
  duration = 1.6,
  prefix = '',
  suffix = '',
  className,
}: {
  to: number
  from?: number
  decimals?: number
  duration?: number
  prefix?: string
  suffix?: string
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  const last = useRef(from)
  useEffect(() => {
    if (!inView) return
    const controls = animate(last.current, to, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        if (ref.current)
          ref.current.textContent =
            prefix + v.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix
      },
    })
    last.current = to
    return () => controls.stop()
  }, [to, inView, decimals, duration, prefix, suffix])
  return (
    <span ref={ref} className={clsx('tabular', className)}>
      {prefix}
      {from.toFixed(decimals)}
      {suffix}
    </span>
  )
}

// ---------------------------------------------------------------- ShinyText
export function ShinyText({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={clsx('shiny-text', className)}>{children}</span>
}

// ---------------------------------------------------------------- SpotlightCard
export function SpotlightCard({
  children,
  className,
  color = 'rgba(255,106,19,0.18)',
  style,
}: {
  children: ReactNode
  className?: string
  color?: string
  style?: CSSProperties
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x: -999, y: -999 })
  return (
    <div
      ref={ref}
      onMouseMove={(e) => {
        const r = ref.current!.getBoundingClientRect()
        setPos({ x: e.clientX - r.left, y: e.clientY - r.top })
      }}
      onMouseLeave={() => setPos({ x: -999, y: -999 })}
      className={clsx('relative overflow-hidden rounded-3xl border border-line bg-panel', className)}
      style={style}
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{ background: `radial-gradient(420px circle at ${pos.x}px ${pos.y}px, ${color}, transparent 60%)` }}
      />
      <div className="relative">{children}</div>
    </div>
  )
}

// ---------------------------------------------------------------- Marquee
export function Marquee({ children, duration = 30, reverse = false, className }: { children: ReactNode; duration?: number; reverse?: boolean; className?: string }) {
  return (
    <div className={clsx('flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]', className)}>
      <div
        className="animate-marquee flex shrink-0 gap-10 pr-10"
        style={{ '--marquee-duration': `${duration}s`, animationDirection: reverse ? 'reverse' : 'normal' } as CSSProperties}
      >
        {children}
        {children}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Magnet
export function Magnet({ children, strength = 0.35, className }: { children: ReactNode; strength?: number; className?: string }) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 220, damping: 18 })
  const sy = useSpring(y, { stiffness: 220, damping: 18 })
  return (
    <motion.div
      className={clsx('inline-block', className)}
      style={{ x: sx, y: sy }}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        x.set((e.clientX - r.left - r.width / 2) * strength)
        y.set((e.clientY - r.top - r.height / 2) * strength)
      }}
      onMouseLeave={() => {
        x.set(0)
        y.set(0)
      }}
    >
      {children}
    </motion.div>
  )
}

// ---------------------------------------------------------------- BlurReveal (scroll)
export function Reveal({ children, delay = 0, className, y = 24 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-8% 0px' }}
      transition={{ duration: 0.8, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  )
}
