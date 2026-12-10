'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown, FlaskConical, Play, RotateCcw, Store } from 'lucide-react'
import { fmt, useGame } from '../../store/GameProvider'
import { Button } from './index'

/**
 * Controles do modo de teste: abre um mercado sem prazo para escalar e simula a
 * rodada round a round, passando por pontuação, valorização, histórico e stats.
 */
export function TestPanel() {
  const { state, dispatch, pending, lineupIds, partial } = useGame()
  const router = useRouter()
  const [open, setOpen] = useState(true)
  if (!state.demoControls) return null

  const test = !!state.test
  const done = state.matches.filter((m) => m.done).length
  const total = state.matches.length

  let body: React.ReactNode
  if (test && state.phase === 'aberto') {
    body = (
      <>
        <p>
          Mercado de teste aberto, sem prazo. Escale seu time ({lineupIds.length}/6) e simule: todos os {total} confrontos são jogados round a round.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1 px-3 py-2 text-xs" onClick={() => router.push('/app/escalacao')}>
            Escalar
          </Button>
          <Button
            className="flex-1 px-3 py-2 text-xs"
            disabled={pending}
            onClick={async () => {
              await dispatch({ type: 'test-sim' })
              router.push('/app/ao-vivo')
            }}
          >
            <Play className="size-3.5" /> Simular rodada
          </Button>
        </div>
      </>
    )
  } else if (test && state.phase === 'aovivo') {
    body = (
      <>
        <p>
          Simulando… <b className="text-white">{done}</b>/{total} partidas encerradas. Sua parcial: <b className="text-white">{fmt(partial)}</b>
        </p>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
          <motion.div className="h-full bg-brand" animate={{ width: `${total ? (done / total) * 100 : 0}%` }} />
        </div>
      </>
    )
  } else if (test && state.phase === 'encerrado') {
    body = (
      <>
        <p>Rodada de teste encerrada. Confira pontos, valorização no Mercado e o histórico. Uma rodada real abre em instantes.</p>
        <Button className="w-full px-3 py-2 text-xs" disabled={pending} onClick={() => dispatch({ type: 'test-open' })}>
          <RotateCcw className="size-3.5" /> Nova rodada de teste
        </Button>
      </>
    )
  } else {
    body = (
      <>
        <p>
          {state.phase === 'aberto'
            ? 'Rodada real com mercado aberto.'
            : state.phase === 'aovivo'
              ? 'Rodada real em andamento — o mercado está fechado.'
              : 'Rodada real encerrada.'}{' '}
          Abra um mercado de teste para escalar e simular as partidas.
        </p>
        <Button className="w-full px-3 py-2 text-xs" disabled={pending} onClick={() => dispatch({ type: 'test-open' })}>
          <Store className="size-3.5" /> Abrir mercado de teste
        </Button>
      </>
    )
  }

  return (
    <div className="fixed right-4 bottom-4 z-40 w-[300px] rounded-2xl border border-amber-400/30 bg-ink-2/95 text-xs text-muted shadow-2xl backdrop-blur">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 px-4 py-3 text-left">
        <FlaskConical className="size-4 text-amber-400" />
        <span className="flex-1 font-bold text-white">Modo teste{test ? ' · ativo' : ''}</span>
        <ChevronDown className={`size-4 transition ${open ? '' : 'rotate-180'}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
            <div className="space-y-3 px-4 pb-4">{body}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
