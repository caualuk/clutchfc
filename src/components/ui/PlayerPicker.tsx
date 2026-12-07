'use client'

import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Search, X } from 'lucide-react'
import { matchesQuery, PLAYERS, ROLE_LABEL, TEAMS, type Role } from '../../data/game'
import { fmt, minToValorize, useGame } from '../../store/GameProvider'
import { Button } from './index'
import { PlayerRow } from './PlayerRow'

/** Gaveta para escolher um jogador para um slot da escalação. */
export function PlayerPicker({ slot, role, onClose }: { slot: string | null; role?: Role; onClose: () => void }) {
  const { state, dispatch, lineupIds } = useGame()
  const [q, setQ] = useState('')
  const [team, setTeam] = useState<string>('all')
  const [limit, setLimit] = useState(40)
  useEffect(() => setLimit(40), [role, team, q])
  const teamsByName = useMemo(() => [...TEAMS].sort((a, b) => a.name.localeCompare(b.name)), [])
  const current = slot ? state.lineup[slot] : null
  const refund = current ? state.prices[current] : 0

  const list = useMemo(
    () =>
      PLAYERS.filter((p) => p.role === role && (team === 'all' || p.teamId === team) && matchesQuery(p, q)).sort(
        (a, b) => state.prices[b.id] - state.prices[a.id],
      ),
    [role, team, q, state.prices],
  )

  return (
    <AnimatePresence>
      {slot && role && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
          <motion.aside
            data-lenis-prevent
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 280, damping: 32 }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-line bg-ink-2"
          >
            <div className="flex items-center justify-between border-b border-line p-5">
              <div>
                <div className="text-xs text-dim">Escolher</div>
                <div className="font-display text-xl font-extrabold">{ROLE_LABEL[role]}</div>
              </div>
              <div className="text-right text-xs text-dim">
                Saldo disponível
                <div className="tabular text-base font-bold text-white">CL$ {fmt(state.cash + refund)}</div>
              </div>
              <button onClick={onClose} className="ml-3 rounded-xl p-2 text-dim hover:bg-white/5 hover:text-white" aria-label="Fechar">
                <X className="size-5" />
              </button>
            </div>
            <div className="space-y-3 border-b border-line p-4">
              <label className="flex h-11 items-center gap-2 rounded-xl border border-line bg-panel px-3 focus-within:border-brand">
                <Search className="size-4 text-dim" />
                <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar jogador, nome ou time" className="w-full bg-transparent text-sm outline-none placeholder:text-dim" />
              </label>
              <select value={team} onChange={(e) => setTeam(e.target.value)} className="h-10 w-full rounded-xl border border-line bg-panel px-3 text-sm outline-none">
                <option value="all">Todos os times</option>
                {teamsByName.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {current && (
                <Button
                  variant="outline"
                  className="mb-2 w-full border-down/40 text-down hover:bg-down/10"
                  onClick={() => {
                    dispatch({ type: 'sell', slot })
                    onClose()
                  }}
                >
                  Vender jogador atual (+CL$ {fmt(refund)})
                </Button>
              )}
              {list.slice(0, limit).map((p, i) => {
                const owned = lineupIds.includes(p.id)
                const afford = state.cash + refund >= state.prices[p.id]
                return (
                  <PlayerRow
                    key={p.id}
                    player={p}
                    index={i}
                    right={
                      <div className="flex items-center gap-3">
                        <div className="hidden text-right text-[11px] text-dim sm:block">
                          Méd <span className="font-bold text-white">{fmt(p.avg)}</span>
                          <div>Mín {fmt(minToValorize(p))}</div>
                        </div>
                        <Button
                          disabled={owned || !afford}
                          className="min-w-24 px-3 py-2 text-xs"
                          onClick={() => {
                            dispatch({ type: 'buy', slot, playerId: p.id })
                            onClose()
                          }}
                        >
                          {owned ? 'No time' : `CL$ ${fmt(state.prices[p.id])}`}
                        </Button>
                      </div>
                    }
                  />
                )
              })}
              {list.length > limit && (
                <Button variant="outline" className="w-full" onClick={() => setLimit((l) => l + 40)}>
                  Mostrar mais ({list.length - limit})
                </Button>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
