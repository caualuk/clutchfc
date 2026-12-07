'use client'

import { useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ArrowRight, Eye, EyeOff, Lock, Mail, Shield, User, UserRound } from 'lucide-react'
import { CountUp, SplitText } from '../components/bits'
import { Button, LiveDot, Logo } from '../components/ui'

const FloatingProps = dynamic(() => import('../three/FloatingProps'), { ssr: false })

function Field({ icon: Icon, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { icon: typeof Mail }) {
  return (
    <label className="group flex h-13 items-center gap-3 rounded-xl border border-white/10 bg-ink px-4 transition focus-within:border-brand focus-within:shadow-[0_0_0_4px_rgba(255,106,19,0.15)]">
      <Icon className="size-4 text-dim transition group-focus-within:text-brand" />
      <input {...props} className="h-full w-full bg-transparent text-[15px] outline-none placeholder:text-dim" />
    </label>
  )
}

export default function Login({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter()
  const root = useRef<HTMLDivElement>(null)
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const signup = mode === 'signup'

  useGSAP(
    () => {
      gsap.from('[data-card]', { y: 40, opacity: 0, duration: 1, ease: 'expo.out', delay: 0.15 })
      gsap.from('[data-stat]', { y: 20, opacity: 0, stagger: 0.08, duration: 0.8, delay: 0.6, ease: 'power3.out' })
      gsap.to('[data-orb]', { x: 60, y: -40, duration: 8, repeat: -1, yoyo: true, ease: 'sine.inOut' })
    },
    { scope: root },
  )

  const call = async (url: string, body?: Record<string, string>, to = '/app') => {
    setError('')
    setLoading(true)
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? 'Não foi possível entrar.')
      router.push(to)
      router.refresh()
    } catch (err) {
      setError((err as Error).message)
      setLoading(false)
    }
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const email = String(fd.get('email') || '').trim()
    const password = String(fd.get('password') || '')
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Digite um e-mail válido.')
    if (password.length < 6) return setError('A senha precisa ter pelo menos 6 caracteres.')
    if (signup) void call('/api/auth/signup', { email, password, name: String(fd.get('name') || ''), club: String(fd.get('club') || '') }, '/app/escalacao')
    else void call('/api/auth/login', { email, password })
  }

  const guest = () => void call('/api/auth/guest', undefined, '/app/escalacao')

  return (
    <div ref={root} className="relative grid min-h-[100dvh] overflow-hidden bg-[radial-gradient(ellipse_at_30%_80%,#2a1408,#07080a_60%)] lg:grid-cols-2">
      <div data-orb className="pointer-events-none absolute -bottom-40 -left-40 size-[700px] rounded-full bg-brand/15 blur-[120px]" />
      <div className="grid-bg pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,#000,transparent_75%)]" />

      <FloatingProps className="pointer-events-none absolute inset-0 opacity-60" />
      <aside className="relative hidden flex-col justify-between p-12 lg:flex">
        <Logo />
        <div>
          <SplitText text={'Escale seu\nfive. Pontue\na cada round.'} className="font-display text-6xl leading-[0.98] font-black tracking-[-0.04em] xl:text-7xl" />
          <p className="mt-7 max-w-md text-lg leading-relaxed text-muted">
            O fantasy game de Counter-Strike 2. Monte seu time com IGL, AWPer, Entry, Lurker, Suporte e Coach — e veja sua pontuação subir em tempo real.
          </p>
        </div>
        <div className="flex gap-12">
          <div data-stat>
            <div className="font-display text-2xl font-extrabold"><CountUp to={128} suffix="K" /></div>
            <div className="text-sm text-dim">técnicos</div>
          </div>
          <div data-stat>
            <div className="font-display text-2xl font-extrabold"><CountUp to={2.4} decimals={1} prefix="+" suffix="M" /></div>
            <div className="text-sm text-dim">kills pontuadas</div>
          </div>
          <div data-stat>
            <div className="flex items-center gap-2 font-display text-2xl font-extrabold text-brand"><LiveDot /> Ao vivo</div>
            <div className="text-sm text-dim">a cada round</div>
          </div>
        </div>
      </aside>

      <main className="relative flex items-center justify-center p-5">
        <div className="absolute top-5 left-5 lg:hidden">
          <Logo />
        </div>
        <motion.div
          data-card
          layout
          className="w-full max-w-[460px] rounded-3xl border border-white/10 bg-panel/90 p-8 shadow-[0_30px_80px_rgba(0,0,0,0.5)] backdrop-blur-xl md:p-10"
        >
          <AnimatePresence mode="wait">
            <motion.div key={mode} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
              <h1 className="font-display text-2xl font-extrabold tracking-tight">{signup ? 'Criar seu clube' : 'Entrar no servidor'}</h1>
              <p className="mt-2 text-sm text-muted">
                {signup ? 'Ganhe CL$ 100 para montar seu primeiro five.' : 'Mercado aberto — escale antes do primeiro pistol round.'}
              </p>
            </motion.div>
          </AnimatePresence>

          <button
            type="button"
            onClick={guest}
            disabled={loading}
            className="mt-7 flex h-13 w-full items-center justify-center gap-2.5 rounded-xl border border-white/12 bg-[#1b1f27] text-[15px] font-semibold transition hover:border-white/25 hover:bg-[#222733] disabled:opacity-50"
          >
            <UserRound className="size-5" />
            Entrar como convidado
          </button>

          <div className="my-6 flex items-center gap-3 text-xs text-dim">
            <span className="h-px flex-1 bg-white/10" /> ou com e-mail <span className="h-px flex-1 bg-white/10" />
          </div>

          <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
            <AnimatePresence initial={false}>
              {signup && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex flex-col gap-3 overflow-hidden"
                >
                  <Field icon={User} name="name" placeholder="Seu nome" autoComplete="name" />
                  <Field icon={Shield} name="club" placeholder="Nome do clube (ex.: Rush B FC)" />
                </motion.div>
              )}
            </AnimatePresence>
            <Field icon={Mail} name="email" type="email" placeholder="voce@clutch.gg" autoComplete="email" />
            <div className="relative">
              <Field icon={Lock} name="password" type={show ? 'text' : 'password'} placeholder="Senha" autoComplete={signup ? 'new-password' : 'current-password'} />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute top-1/2 right-3 -translate-y-1/2 p-1 text-dim hover:text-white" aria-label="Mostrar senha">
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {!signup && (
              <div className="flex justify-end">
                <button type="button" className="text-xs text-dim hover:text-brand">Esqueci minha senha</button>
              </div>
            )}
            <AnimatePresence>
              {error && (
                <motion.p initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: [0, -6, 6, -3, 0] }} exit={{ opacity: 0 }} className="text-sm text-down">
                  {error}
                </motion.p>
              )}
            </AnimatePresence>
            <Button type="submit" disabled={loading} className="mt-2 h-14 text-base">
              {loading ? (
                <span className="size-5 animate-spin rounded-full border-2 border-ink/30 border-t-ink" />
              ) : (
                <>
                  {signup ? 'Criar clube e escalar' : 'Entrar e escalar'} <ArrowRight className="size-4" />
                </>
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            {signup ? (
              <>
                Já tem um clube?{' '}
                <Link href="/login" className="font-semibold text-brand hover:underline">Entrar</Link>
              </>
            ) : (
              <>
                Novo por aqui?{' '}
                <Link href="/cadastro" className="font-semibold text-brand hover:underline">Criar conta grátis</Link>
              </>
            )}
          </p>
        </motion.div>
      </main>
    </div>
  )
}
