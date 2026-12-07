'use client'

import { Float } from '@react-three/drei'
import { Label } from './Label'
import { Stage } from './Stage'
import { Trophy } from './models'

interface Entry {
  club: string
  total: number
  me?: boolean
}

const SLOTS = [
  { x: -2.8, h: 1.1, color: '#d4d4d8', label: '2º' },
  { x: 0, h: 1.7, color: '#ffb36b', label: '1º' },
  { x: 2.8, h: 0.75, color: '#c2763a', label: '3º' },
]

/** Pódio 3D com os 3 primeiros da liga (carregado sob demanda). */
export default function Podium3D({ top }: { top: Entry[] }) {
  const order = [top[1], top[0], top[2]]
  return (
    <div className="relative h-72 overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-[#1b0f07] via-panel to-panel">
      <Stage className="absolute inset-0" camera={[0, 2.5, 6.6]} lookAt={[0, 1.1, 0]} parallax={0.8} fog={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[7, 48]} />
          <meshStandardMaterial color="#111317" />
        </mesh>
        {SLOTS.map((s, i) => {
          const e = order[i]
          if (!e) return null
          return (
            <group key={s.label} position={[s.x, 0, 0]}>
              <mesh position={[0, s.h / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.2, s.h, 1.6]} />
                <meshStandardMaterial color={e.me ? '#3a1d0b' : '#1b1e24'} metalness={0.3} roughness={0.5} />
              </mesh>
              <mesh position={[0, s.h + 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[2.2, 1.6]} />
                <meshStandardMaterial color={e.me ? '#ff6a13' : s.color} emissive={e.me ? '#ff6a13' : '#000'} emissiveIntensity={0.25} />
              </mesh>
              <Float speed={2} floatIntensity={0.6} rotationIntensity={0}>
                <Trophy position={[0, s.h + 0.05, 0]} scale={0.75} color={s.color} />
              </Float>
              <Label position={[0, s.h / 2, 0.81]} distanceFactor={5} style={{ pointerEvents: 'none' }}>
                <div className="w-36 text-center">
                  <div className="font-display text-2xl font-black text-white">{s.label}</div>
                  <div className={`truncate text-sm font-bold ${e.me ? 'text-brand' : 'text-white'}`}>{e.club}</div>
                  <div className="font-mono text-xs text-muted">{e.total.toFixed(2).replace('.', ',')}</div>
                </div>
              </Label>
            </group>
          )
        })}
      </Stage>
    </div>
  )
}
