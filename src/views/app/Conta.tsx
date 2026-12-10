'use client'

import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import clsx from 'clsx'
import { AlertTriangle, CheckCircle2, KeyRound, LogOut, Mail, MonitorSmartphone, Shield, Trash2, UserRound } from 'lucide-react'
import type { PublicUser } from '../../data/types'
import { useGame } from '../../store/GameProvider'
import { Button } from '../../components/ui'
import { passwordProblem } from '../../lib/password'

interface Info {
  user: PublicUser
  createdAt: number
  sessions: number
}

async function send<T>(url: string, method: string, body?: unknown): Promise<T> {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error ?? 'Não foi possível salvar agora.')
  return d as T
}

/** Configurações da conta: dados, e-mail, senha, aparelhos conectados e exclusão. */
export default function Conta() {
  const { dispatch } = useGame()
  const router = useRouter()
  const [info, setInfo] = useState<Info | null>(null)

  useEffect(() => {
    send<Info>('/api/account', 'GET').then(setInfo).catch(() => {})
  }, [])

  // depois de salvar: atualiza a tela e o estado da área logada (nome/clube no menu)
  const done = (i: Info) => {
    setInfo(i)
    router.refresh()
  }

  if (!info) return <div className="h-96 animate-pulse rounded-3xl bg-panel" />
  const guest = info.user.guest

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-black tracking-tight md:text-4xl">Conta</h1>
      <p className="mt-1 mb-6 text-sm text-dim">
        {guest ? 'Você está jogando como convidado.' : info.user.email} · desde {new Date(info.createdAt).toLocaleDateString('pt-BR')}
      </p>

      <div className="space-y-5">
        {guest && <Upgrade info={info} onDone={done} />}

        <Card icon={UserRound} title="Perfil" desc="Como você aparece na liga, para os amigos e nas comunidades.">
          <Form
            fields={[
              { name: 'name', label: 'Seu nome', value: info.user.name, max: 40 },
              { name: 'club', label: 'Nome do clube', value: info.user.club, max: 40 },
            ]}
            submit="Salvar perfil"
            onSubmit={(v) => send<Info>('/api/account', 'PATCH', v).then(done)}
          />
        </Card>

        {!guest && (
          <>
            <Card icon={Mail} title="E-mail" desc={`Atual: ${info.user.email}. Para trocar, confirme com a sua senha.`}>
              <Form
                fields={[
                  { name: 'email', label: 'Novo e-mail', type: 'email', auto: 'email' },
                  { name: 'password', label: 'Senha atual', type: 'password', auto: 'current-password' },
                ]}
                submit="Trocar e-mail"
                reset
                onSubmit={(v) => send<Info>('/api/account/email', 'POST', v).then(done)}
              />
            </Card>

            <Card icon={KeyRound} title="Senha" desc="Ao trocar a senha, os outros aparelhos conectados são desconectados.">
              <Form
                fields={[
                  { name: 'current', label: 'Senha atual', type: 'password', auto: 'current-password' },
                  { name: 'next', label: 'Nova senha', type: 'password', auto: 'new-password', hint: 'Mínimo de 8 caracteres, com letras e números.' },
                  { name: 'confirm', label: 'Repita a nova senha', type: 'password', auto: 'new-password' },
                ]}
                submit="Trocar senha"
                reset
                validate={(v) => passwordProblem(v.next) ?? (v.next !== v.confirm ? 'As senhas não são iguais.' : null)}
                onSubmit={(v) => send<Info>('/api/account/password', 'POST', { current: v.current, next: v.next }).then(done)}
              />
            </Card>
          </>
        )}

        <Card icon={MonitorSmartphone} title="Aparelhos conectados" desc={`Sua conta está conectada em ${info.sessions} ${info.sessions === 1 ? 'aparelho' : 'aparelhos'}.`}>
          <div className="flex flex-wrap gap-2">
            {info.sessions > 1 && (
              <ActionButton variant="outline" onClick={() => send<Info>('/api/account/sessions', 'DELETE').then(setInfo)} ok="Outros aparelhos desconectados.">
                <Shield className="size-4" /> Sair dos outros aparelhos
              </ActionButton>
            )}
            <Button variant="ghost" onClick={() => dispatch({ type: 'logout' })} className="px-4 py-2.5">
              <LogOut className="size-4" /> Sair deste aparelho
            </Button>
          </div>
        </Card>

        <DeleteAccount guest={guest} />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- convidado → conta completa
function Upgrade({ info, onDone }: { info: Info; onDone: (i: Info) => void }) {
  return (
    <section className="rounded-3xl border border-brand/40 bg-brand/[0.06] p-5 md:p-6">
      <div className="mb-4 flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-brand" />
        <div>
          <h2 className="font-display text-lg font-extrabold">Salve seu clube</h2>
          <p className="text-sm text-muted">
            Conta de convidado só existe neste navegador: se você sair ou limpar os cookies, perde o time. Crie login e senha — o time, os pontos e os amigos continuam.
          </p>
        </div>
      </div>
      <Form
        fields={[
          { name: 'name', label: 'Seu nome', value: info.user.name, max: 40 },
          { name: 'club', label: 'Nome do clube', value: info.user.club, max: 40 },
          { name: 'email', label: 'E-mail', type: 'email', auto: 'email' },
          { name: 'password', label: 'Senha', type: 'password', auto: 'new-password', hint: 'Mínimo de 8 caracteres, com letras e números.' },
        ]}
        submit="Criar minha conta"
        validate={(v) => passwordProblem(v.password)}
        onSubmit={(v) => send<Info>('/api/account/upgrade', 'POST', v).then(onDone)}
      />
    </section>
  )
}

// ---------------------------------------------------------------- exclusão
function DeleteAccount({ guest }: { guest: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <section className="rounded-3xl border border-down/30 bg-panel p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Trash2 className="mt-0.5 size-5 shrink-0 text-down" />
          <div>
            <h2 className="font-display text-lg font-extrabold">Excluir conta</h2>
            <p className="text-sm text-muted">Apaga para sempre seu clube, pontos, amizades e as comunidades que você criou. Não dá para desfazer.</p>
          </div>
        </div>
        {!open && (
          <Button variant="outline" onClick={() => setOpen(true)} className="border-down/40 px-4 py-2.5 text-down hover:border-down">
            Excluir minha conta
          </Button>
        )}
      </div>
      {open && (
        <div className="mt-4">
          <Form
            fields={[
              ...(guest ? [] : [{ name: 'password', label: 'Senha atual', type: 'password', auto: 'current-password' }]),
              { name: 'confirm', label: 'Digite EXCLUIR para confirmar' },
            ]}
            submit="Excluir definitivamente"
            danger
            validate={(v) => (v.confirm.trim().toUpperCase() !== 'EXCLUIR' ? 'Digite EXCLUIR para confirmar.' : null)}
            onSubmit={(v) =>
              send('/api/account', 'DELETE', v).then(() => {
                window.location.href = '/'
              })
            }
          />
        </div>
      )}
    </section>
  )
}

// ---------------------------------------------------------------- peças
function Card({ icon: Icon, title, desc, children }: { icon: typeof Mail; title: string; desc: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-panel p-5 md:p-6">
      <div className="mb-4 flex items-start gap-3">
        <Icon className="mt-0.5 size-5 shrink-0 text-brand" />
        <div>
          <h2 className="font-display text-lg font-extrabold">{title}</h2>
          <p className="text-sm text-muted">{desc}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

interface FieldSpec {
  name: string
  label: string
  type?: string
  value?: string
  max?: number
  auto?: string
  hint?: string
}

function Form({
  fields,
  submit,
  onSubmit,
  validate,
  reset,
  danger,
}: {
  fields: FieldSpec[]
  submit: string
  onSubmit: (v: Record<string, string>) => Promise<unknown>
  validate?: (v: Record<string, string>) => string | null
  reset?: boolean
  danger?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState(false)

  const handle = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const v = Object.fromEntries(fields.map((f) => [f.name, String(new FormData(form).get(f.name) ?? '')]))
    const problem = validate?.(v)
    setOk(false)
    if (problem) return setError(problem)
    setError(null)
    setBusy(true)
    try {
      await onSubmit(v)
      setOk(true)
      if (reset) form.reset()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handle} className="grid gap-3 sm:grid-cols-2" noValidate>
      {fields.map((f) => (
        <label key={f.name} className={clsx('flex flex-col gap-1.5 text-xs font-semibold text-dim', fields.length % 2 === 1 && 'sm:col-span-2')}>
          {f.label}
          <input
            name={f.name}
            type={f.type ?? 'text'}
            defaultValue={f.value}
            maxLength={f.max}
            autoComplete={f.auto}
            className="h-11 rounded-xl border border-line bg-ink-2 px-3 text-sm font-normal text-white outline-none focus:border-brand/60"
          />
          {f.hint && <span className="font-normal">{f.hint}</span>}
        </label>
      ))}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={busy} className={clsx('px-5 py-2.5', danger && 'from-down to-down text-white shadow-none')}>
          {busy ? <span className="size-4 animate-spin rounded-full border-2 border-current/30 border-t-current" /> : submit}
        </Button>
        {error && (
          <span className="text-sm text-down" role="alert">
            {error}
          </span>
        )}
        {ok && !error && (
          <span className="flex items-center gap-1 text-sm text-up">
            <CheckCircle2 className="size-4" /> Salvo
          </span>
        )}
      </div>
    </form>
  )
}

function ActionButton({ children, onClick, ok, variant }: { children: ReactNode; onClick: () => Promise<unknown>; ok: string; variant?: 'outline' | 'ghost' }) {
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | string>('idle')
  return (
    <span className="flex items-center gap-3">
      <Button
        variant={variant}
        disabled={state === 'busy'}
        className="px-4 py-2.5"
        onClick={() => {
          setState('busy')
          onClick()
            .then(() => setState('ok'))
            .catch((e: Error) => setState(e.message))
        }}
      >
        {children}
      </Button>
      {state === 'ok' && <span className="text-sm text-up">{ok}</span>}
      {state !== 'ok' && state !== 'idle' && state !== 'busy' && <span className="text-sm text-down">{state}</span>}
    </span>
  )
}
