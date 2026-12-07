'use client'

import { Float } from '@react-three/drei'
import { PLAYERS } from '../data/game'
import { Stage } from './Stage'
import { C4, Coin, Token3D, Trophy } from './models'

/** Objetos do universo CS2 flutuando — fundo imersivo do login/cadastro. */
export default function FloatingProps({ className }: { className?: string }) {
  const stars = PLAYERS.filter((p) => p.role !== 'COACH')
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 3)
  return (
    <Stage className={className} camera={[0, 1.5, 9]} lookAt={[0, 0.5, 0]} parallax={1.2} fog={false}>
      <Float speed={1.6} rotationIntensity={0.8} floatIntensity={1.2}>
        <group position={[2.6, 2.2, -1]} rotation={[0.5, -0.6, 0.2]}>
          <C4 scale={1.4} />
        </group>
      </Float>
      <Float speed={2.2} floatIntensity={1.6}>
        <Coin position={[-2.8, 2.4, 0]} scale={0.6} spin={1.2} />
      </Float>
      <Float speed={1.8} floatIntensity={1.4}>
        <Coin position={[3.6, -1.6, 1]} scale={0.4} spin={2} />
      </Float>
      <Float speed={1.2} rotationIntensity={0.3} floatIntensity={0.8}>
        <Trophy position={[-3.3, -2.2, -1]} scale={1.1} />
      </Float>
      {stars.map((p, i) => (
        <Float key={p.id} speed={1.4 + i * 0.3} floatIntensity={0.8} rotationIntensity={0.2}>
          <Token3D target={[-0.9 + i * 1.3, -1.6 + (i % 2) * 0.4, 1.5]} player={p} role={p.role} captain={i === 0} scale={1.1} />
        </Float>
      ))}
    </Stage>
  )
}
