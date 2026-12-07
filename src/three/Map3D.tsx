'use client'

import type { Formation } from '../data/game'
import { Stage } from './Stage'
import { Arena } from './Arena'

/** Mapa tático 3D orbitável usado na tela de Escalação (carregado sob demanda). */
export default function Map3D(props: {
  formation: Formation
  lineup: Record<string, string | null>
  captainId: string | null
  points: Record<string, number>
  pulses: Record<string, { delta: number; n: number }>
  live: boolean
  onSlot: (slot: string) => void
}) {
  return (
    <div className="noise relative aspect-[400/560] w-full overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-b from-[#17271f] to-[#0b1411]">
      <Stage className="absolute inset-0" camera={[0, 17, 10.5]} lookAt={[0, 0, 0.6]} orbit fog={false}>
        <Arena {...props} planted={props.live ? 'A' : null} />
      </Stage>
      <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 font-display text-sm font-extrabold text-white/30">
        CLUTCH<span className="text-brand/60">FC</span>
      </div>
    </div>
  )
}
