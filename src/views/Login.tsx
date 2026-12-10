'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, Shield, User, UserRound } from 'lucide-react'
import { CountUp, SplitText } from '../components/bits'
import { Button, LiveDot, Logo } from '../components/ui'
import { passwordProblem } from '../lib/password'

const FloatingProps = dynamic(() => import('../three/FloatingProps'), { ssr: false })

function Field({ icon: Icon, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { icon: typeof Mail }) {
  return (
    <label className="group flex h-13 items-center gap-3 rounded-xl border border-white/10 bg-ink px-4 transition focus-within:border-brand focus-within:shadow-[0_0_0_4px_rgba(255,106,19,0.15)]">
      <Icon className="size-4 text-dim transition group-focus-within:text-brand" />
      <input {...props} className="h-full w-full bg-transparent text-[15px] outline-none placeholder:text-dim" />
    </label>
  )
}

export type AuthMode = 'login' | 'signup' | 'forgot' | 'reset'
export interface PlatformStats {
  coaches: number
  players: number
  teams: number
}

const TITLES: Record<AuthMode, [string, string]> = {
  login: ['Entrar no servidor', 'Mercado aberto — escale antes do primeiro pistol round.'],
  signup: ['Criar seu clube', 'Ganhe CL$ 100 para montar seu primeiro five.'],
  forgot: ['Esqueci minha senha', 'Digite o e-mail da conta: enviamos um link para criar uma nova senha.'],
  reset: ['Criar nova senha', 'Escolha uma senha nova para a sua conta.'],
}

export default function Login({ mode, stats }: { mode: AuthMode; stats: PlatformStats }) {
  const router = useRouter()
  const token = useSearchParams().get('token') ?? ''
  const [sent, setSent] = useState(false)
  const [tokenOk, setTokenOk] = useState<boolean | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const signup = mode === 'signup'
  const [title, subtitle] = TITLES[mode]

  // link de redefinição: confere se ainda vale antes de mostrar o formulário
  useEffect(() => {
    if (mode !== 'reset') return
    if (!token) return setTokenOk(false)
    fetch(`/api/auth/reset?token=${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { valid: boolean }) => setTokenOk(d.valid))
      .catch(() => setTokenOk(false))
  }, [mode, token])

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
    if (mode === 'reset') {
      const problem = passwordProblem(password)
      if (problem) return setError(problem)
      if (password !== String(fd.get('confirm') || '')) return setError('As senhas não são iguais.')
      return void call('/api/auth/reset', { token, password })
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Digite um e-mail válido.')
    if (mode === 'forgot') {
      setError('')
      setLoading(true)
      fetch('/api/auth/forgot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) })
        .then(async (r) => {
          const d = await r.json().catch(() => ({}))
          if (!r.ok) throw new Error(d.error ?? 'Não foi possível enviar agora.')
          setSent(true)
        })
        .catch((err: Error) => setError(err.message))
        .finally(() => setLoading(false))
      return
    }
    if (!password) return setError('Digite sua senha.')
    if (signup && passwordProblem(password)) return setError(passwordProblem(password)!)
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
            <div className="font-display text-2xl font-extrabold"><CountUp to={stats.players} /></div>
            <div className="text-sm text-dim">jogadores reais no mercado</div>
          </div>
          <div data-stat>
            <div className="font-display text-2xl font-extrabold"><CountUp to={stats.teams} /></div>
            <div className="text-sm text-dim">times do circuito</div>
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
              <h1 className="font-display text-2xl font-extrabold tracking-tight">{title}</h1>
              <p className="mt-2 text-sm text-muted">{subtitle}</p>
            </motion.div>
          </AnimatePresence>

          {(mode === 'login' || mode === 'signup') && (
            <>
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
            </>
          )}

          {mode === 'forgot' && sent ? (
            <div className="mt-7 flex flex-col items-center gap-3 rounded-2xl border border-up/30 bg-up/5 p-6 text-center text-sm text-muted">
              <CheckCircle2 className="size-8 text-up" />
              <span className="font-bold text-white">Pedido recebido</span>
              Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Ele vale por 30 minutos — confira também a caixa de spam.
            </div>
          ) : mode === 'reset' && tokenOk === null ? (
            <div className="mt-7 h-40 animate-pulse rounded-2xl bg-white/5" />
          ) : mode === 'reset' && !tokenOk ? (
            <div className="mt-7 rounded-2xl border border-down/30 bg-down/5 p-6 text-center text-sm text-muted">
              <span className="mb-2 block font-bold text-white">Link inválido ou expirado</span>
              Os links valem por 30 minutos e só podem ser usados uma vez.{' '}
              <Link href="/recuperar-senha" className="font-semibold text-brand hover:underline">Pedir um novo link</Link>
            </div>
          ) : (
            <form onSubmit={submit} className={`flex flex-col gap-3 ${mode === 'forgot' || mode === 'reset' ? 'mt-7' : ''}`} noValidate>
              <AnimatePresence initial={false}>
                {signup && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex flex-col gap-3 overflow-hidden"
                  >
                    <Field icon={User} name="name" placeholder="Seu nome" autoComplete="name" maxLength={40} />
                    <Field icon={Shield} name="club" placeholder="Nome do clube (ex.: Rush B FC)" maxLength={40} />
                  </motion.div>
                )}
              </AnimatePresence>
              {mode !== 'reset' && <Field icon={Mail} name="email" type="email" placeholder="voce@clutch.gg" autoComplete="email" />}
              {mode !== 'forgot' && (
                <div className="relative">
                  <Field
                    icon={Lock}
                    name="password"
                    type={show ? 'text' : 'password'}
                    placeholder={mode === 'reset' ? 'Nova senha' : 'Senha'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  />
                  <button type="button" onClick={() => setShow((s) => !s)} className="absolute top-1/2 right-3 -translate-y-1/2 p-1 text-dim hover:text-white" aria-label="Mostrar senha">
                    {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              )}
              {mode === 'reset' && <Field icon={Lock} name="confirm" type={show ? 'text' : 'password'} placeholder="Repita a nova senha" autoComplete="new-password" />}
              {(signup || mode === 'reset') && <p className="px-1 text-xs text-dim">Mínimo de 8 caracteres, com letras e números.</p>}
              {mode === 'login' && (
                <div className="flex justify-end">
                  <Link href="/recuperar-senha" className="text-xs text-dim hover:text-brand">
                    Esqueci minha senha
                  </Link>
                </div>
              )}
              <AnimatePresence>
                {error && (
                  <motion.p initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: [0, -6, 6, -3, 0] }} exit={{ opacity: 0 }} className="text-sm text-down" role="alert">
                    {error}
                  </motion.p>
                )}
              </AnimatePresence>
              <Button type="submit" disabled={loading} className="mt-2 h-14 text-base">
                {loading ? (
                  <span className="size-5 animate-spin rounded-full border-2 border-ink/30 border-t-ink" />
                ) : (
                  <>
                    {{ login: 'Entrar e escalar', signup: 'Criar clube e escalar', forgot: 'Enviar link', reset: 'Salvar nova senha e entrar' }[mode]} <ArrowRight className="size-4" />
                  </>
                )}
              </Button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-muted">
            {signup ? (
              <>
                Já tem um clube?{' '}
                <Link href="/login" className="font-semibold text-brand hover:underline">Entrar</Link>
              </>
            ) : mode === 'login' ? (
              <>
                Novo por aqui?{' '}
                <Link href="/cadastro" className="font-semibold text-brand hover:underline">Criar conta grátis</Link>
              </>
            ) : (
              <Link href="/login" className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline">
                <ArrowLeft className="size-4" /> Voltar para o login
              </Link>
            )}
          </p>
        </motion.div>
      </main>
    </div>
  )
}
