'use client'

/**
 * O "campo" 3D do Clutch FC: um mapa tático low-poly (sites A/B, mid, spawn)
 * onde os jogadores escalados aparecem como tokens na posição da formação.
 */
import { Label } from './Label'
import type { ReactNode } from 'react'
import { playerById, ROLE_LABEL, type Formation } from '../data/game'
import { C4, Crate, Smoke, Token3D } from './models'

export const MAP_W = 10
export const MAP_D = 14

/** converte a posição % do slot (mesma do mapa 2D) para coordenadas 3D */
export const slotTo3D = (x: number, y: number): [number, number, number] => [(x / 100 - 0.5) * MAP_W, 0, (y / 100 - 0.5) * MAP_D]

function Wall({ x, z, w, d, h = 0.45 }: { x: number; z: number; w: number; d: number; h?: number }) {
  return (
    <mesh position={[x, h / 2, z]} castShadow receiveShadow>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color="#1f2d27" roughness={0.85} />
    </mesh>
  )
}

function Zone({ x, z, w, d, color = '#ffffff', opacity = 0.04 }: { x: number; z: number; w: number; d: number; color?: string; opacity?: number }) {
  return (
    <group position={[x, 0.012, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color={color} transparent opacity={opacity} />
      </mesh>
      <lineLoop rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[new Float32Array([-w / 2, -d / 2, 0, w / 2, -d / 2, 0, w / 2, d / 2, 0, -w / 2, d / 2, 0]), 3]}
          />
        </bufferGeometry>
        <lineBasicMaterial color="#ffffff" transparent opacity={0.18} />
      </lineLoop>
    </group>
  )
}

function SiteLabel({ x, z, children }: { x: number; z: number; children: ReactNode }) {
  return (
    <Label position={[x, 0.02, z]} distanceFactor={6} zIndex={1} style={{ pointerEvents: 'none' }}>
      <span className="font-display text-[120px] leading-none font-black text-white/10 select-none">{children}</span>
    </Label>
  )
}

export function MapGround() {
  return (
    <group>
      {/* chão */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[MAP_W + 1.2, MAP_D + 1.2]} />
        <meshStandardMaterial color="#12201b" roughness={0.95} />
      </mesh>
      <gridHelper args={[MAP_D + 1, 30, '#25392f', '#1a2a23']} position={[0, 0.005, 0]} />

      {/* sites e corredores */}
      <Zone x={-2.85} z={-4.95} w={3.25} d={3} opacity={0.05} />
      <Zone x={2.85} z={-4.95} w={3.25} d={3} opacity={0.05} />
      <Zone x={0} z={-0.4} w={2} d={4.75} opacity={0.035} />
      <Zone x={0} z={5.2} w={5.5} d={2.45} opacity={0.035} />
      <SiteLabel x={-2.85} z={-4.95}>A</SiteLabel>
      <SiteLabel x={2.85} z={-4.95}>B</SiteLabel>

      {/* círculos de bomba */}
      {[-2.85, 2.85].map((x) => (
        <mesh key={x} position={[x, 0.02, -4.95]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.55, 0.62, 48]} />
          <meshBasicMaterial color="#FF6A13" transparent opacity={0.45} />
        </mesh>
      ))}

      {/* paredes baixas */}
      <Wall x={-2.85} z={-6.55} w={3.4} d={0.15} />
      <Wall x={2.85} z={-6.55} w={3.4} d={0.15} />
      <Wall x={-4.55} z={-4.95} w={0.15} d={3.2} />
      <Wall x={4.55} z={-4.95} w={0.15} d={3.2} />
      <Wall x={-1.05} z={-0.4} w={0.15} d={4.6} h={0.7} />
      <Wall x={1.05} z={-0.4} w={0.15} d={4.6} h={0.7} />
      <Wall x={-3.6} z={0.1} w={0.15} d={3.4} />
      <Wall x={3.6} z={0.1} w={0.15} d={3.4} />
      <Wall x={0} z={6.5} w={5.6} d={0.15} />

      {/* caixas */}
      <Crate position={[-3.9, 0, -3.9]} />
      <Crate position={[-3.3, 0, -3.9]} size={0.45} />
      <Crate position={[3.9, 0, -5.9]} />
      <Crate position={[1.6, 0, -2.6]} size={0.5} />
      <Crate position={[-1.6, 0, 2.4]} size={0.55} />
      <Crate position={[2.4, 0, 3.6]} />

      <Smoke position={[-3.4, 0.3, -1.2]} size={1.1} />
    </group>
  )
}

interface ArenaProps {
  formation: Formation
  lineup: Record<string, string | null>
  captainId?: string | null
  points?: Record<string, number>
  pulses?: Record<string, { delta: number; n: number }>
  live?: boolean
  showPrice?: (playerId: string) => ReactNode
  onSlot?: (slotKey: string) => void
  onToken?: (playerId: string) => void
  planted?: 'A' | 'B' | null
}

export function Arena({ formation, lineup, captainId, points = {}, pulses = {}, live, showPrice, onSlot, onToken, planted = 'A' }: ArenaProps) {
  return (
    <group>
      <MapGround />
      {planted && <C4 position={[planted === 'A' ? -2.85 : 2.85, 0, -4.95]} rotation={0.6} scale={0.8} />}
      {formation.slots.map((s) => {
        const pid = lineup[s.key]
        const p = pid ? playerById(pid) : undefined
        const pts = p ? (points[p.id] ?? 0) * (p.id === captainId ? 1.5 : 1) : 0
        return (
          <Token3D
            key={s.key}
            target={slotTo3D(s.x, s.y)}
            scale={1.25}
            player={p}
            role={s.role}
            captain={!!p && p.id === captainId}
            label={
              p ? (
                <span className="inline-flex items-center gap-1">
                  {p.photo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.photo} alt="" className="size-4 rounded-full bg-white/20 object-cover object-top" />
                  )}
                  {p.nick.toUpperCase()}
                </span>
              ) : (
                ROLE_LABEL[s.role].toUpperCase()
              )
            }
            sub={
              p && live ? (
                <span className={pts > 0 ? 'text-up' : pts < 0 ? 'text-down' : 'text-white/60'}>{pts.toFixed(2).replace('.', ',')}</span>
              ) : p ? (
                <span className="text-white/60">{s.role === 'COACH' ? 'TEC' : s.role}</span>
              ) : null
            }
            pulse={p ? pulses[p.id] : undefined}
            tag={p && showPrice ? showPrice(p.id) : undefined}
            onClick={
              onSlot || onToken
                ? (e) => {
                    e.stopPropagation()
                    if (p && onToken) onToken(p.id)
                    else onSlot?.(s.key)
                  }
                : undefined
            }
          />
        )
      })}
    </group>
  )
}
