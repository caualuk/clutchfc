'use client'

/**
 * Modelos 3D procedurais do Clutch FC — tudo gerado em código (sem assets externos):
 * token de jogador, C4, smoke, caixas, moeda CL$ e troféu.
 */
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Edges, RoundedBox } from '@react-three/drei'
import { Label } from './Label'
import * as THREE from 'three'
import { AnimatePresence, motion } from 'motion/react'
import { teamById, type Player, type Role } from '../data/game'

const ORANGE = '#FF6A13'

// ------------------------------------------------------------------ Token de jogador
export interface TokenProps {
  target: [number, number, number]
  player?: Player
  role: Role
  captain?: boolean
  dim?: boolean
  label?: ReactNode
  sub?: ReactNode
  pulse?: { delta: number; n: number }
  tag?: ReactNode
  onClick?: (e: ThreeEvent<MouseEvent>) => void
  scale?: number
}

export function Token3D({ target, player, role, captain, dim, label, sub, pulse, tag, onClick, scale = 1 }: TokenProps) {
  const group = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const body = useRef<THREE.Group>(null)
  const team = player ? teamById(player.teamId) : undefined
  const color = team?.color ?? '#3f3f46'
  const color2 = team?.color2 ?? '#18181b'
  const seed = useMemo(() => Math.random() * Math.PI * 2, [])
  const tgt = useMemo(() => new THREE.Vector3(...target), [target])

  useFrame((state, dt) => {
    const g = group.current
    if (!g) return
    // desliza até a posição da formação
    g.position.lerp(tgt, 1 - Math.pow(0.001, dt))
    const t = state.clock.elapsedTime
    if (body.current) {
      const lift = captain ? 0.35 : 0
      body.current.position.y = THREE.MathUtils.lerp(body.current.position.y, lift + Math.sin(t * 1.6 + seed) * 0.05, 0.1)
    }
    if (ring.current) ring.current.rotation.z += dt * 1.4
  })

  return (
    <group
      ref={group}
      position={target}
      scale={scale}
      onClick={onClick}
      onPointerOver={(e) => {
        if (!onClick) return
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      {/* base */}
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.46, 0.5, 0.08, 40]} />
        <meshStandardMaterial color={player ? color2 : '#111317'} metalness={0.3} roughness={0.5} transparent opacity={dim ? 0.4 : 1} />
      </mesh>
      <mesh position={[0, 0.085, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.4, 0.46, 48]} />
        <meshBasicMaterial color={player ? color : '#71717a'} transparent opacity={player ? 0.9 : 0.5} />
      </mesh>
      {captain && (
        <mesh ref={ring} position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.62, 0.025, 12, 64, Math.PI * 1.6]} />
          <meshBasicMaterial color={ORANGE} toneMapped={false} />
        </mesh>
      )}

      {player ? (
        <group ref={body}>
          {/* corpo */}
          <mesh position={[0, 0.5, 0]} castShadow>
            <capsuleGeometry args={[0.2, 0.42, 6, 16]} />
            <meshStandardMaterial color="#1b1e24" roughness={0.6} />
          </mesh>
          {/* faixa do time */}
          <mesh position={[0, 0.56, 0]}>
            <cylinderGeometry args={[0.205, 0.205, 0.1, 24]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} />
          </mesh>
          {/* cabeça */}
          <mesh position={[0, 0.98, 0]} castShadow>
            <sphereGeometry args={[0.17, 24, 24]} />
            <meshStandardMaterial color={color} roughness={0.35} metalness={0.2} />
          </mesh>
          {/* headset / boné do coach */}
          {role === 'COACH' ? (
            <mesh position={[0, 1.08, 0.02]} rotation={[-0.2, 0, 0]}>
              <cylinderGeometry args={[0.18, 0.18, 0.06, 24]} />
              <meshStandardMaterial color="#0b0d10" />
            </mesh>
          ) : (
            <mesh position={[0, 1.0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <torusGeometry args={[0.19, 0.025, 8, 24, Math.PI]} />
              <meshStandardMaterial color="#0b0d10" />
            </mesh>
          )}
          {role === 'AWP' && (
            <mesh position={[0.22, 0.62, 0.08]} rotation={[0.2, 0.3, Math.PI / 2.4]} castShadow>
              <boxGeometry args={[0.05, 0.75, 0.06]} />
              <meshStandardMaterial color="#2b3a2e" />
            </mesh>
          )}
          {captain && (
            <Label position={[0, 1.45, 0]} distanceFactor={12} zIndex={20}>
              <div className="grid size-7 place-items-center rounded-full bg-brand font-display text-sm font-black text-ink shadow-[0_0_20px_rgba(255,106,19,0.8)]">C</div>
            </Label>
          )}
        </group>
      ) : (
        <Label position={[0, 0.5, 0]} distanceFactor={12} zIndex={10}>
          <div className="grid size-10 place-items-center rounded-full border-2 border-dashed border-white/40 bg-black/40 text-xl text-white/70 backdrop-blur">+</div>
        </Label>
      )}

      {(label || sub) && (
        <Label position={[0, -0.05, 0.55]} distanceFactor={12} zIndex={10} style={{ pointerEvents: 'none' }}>
          <div className="flex flex-col items-center gap-0.5 whitespace-nowrap">
            {label && <span className="rounded-md bg-black/70 px-1.5 text-[11px] font-extrabold tracking-wide text-white backdrop-blur">{label}</span>}
            {sub && <span className="font-mono text-[11px] font-bold">{sub}</span>}
          </div>
        </Label>
      )}

      {tag && (
        <Label position={[0, 1.75, 0]} distanceFactor={12} zIndex={30} style={{ pointerEvents: 'none' }}>
          {tag}
        </Label>
      )}

      <Label position={[0, 1.55, 0]} distanceFactor={12} zIndex={40} style={{ pointerEvents: 'none' }}>
        <AnimatePresence>
          {pulse && pulse.delta !== 0 && (
            <motion.span
              key={pulse.n}
              initial={{ opacity: 0, y: 10, scale: 0.6 }}
              animate={{ opacity: 1, y: -14, scale: 1 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className={`block rounded-full px-2 py-0.5 font-mono text-xs font-bold shadow-lg ${pulse.delta > 0 ? 'bg-up text-ink' : 'bg-down text-white'}`}
            >
              {pulse.delta > 0 ? '+' : ''}
              {pulse.delta.toFixed(2).replace('.', ',')}
            </motion.span>
          )}
        </AnimatePresence>
      </Label>
    </group>
  )
}

// ------------------------------------------------------------------ C4
export function C4({ position = [0, 0, 0] as [number, number, number], rotation = 0, scale = 1 }) {
  const led = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    if (led.current) led.current.color.set(Math.sin(clock.elapsedTime * 8) > 0.2 ? '#ff2d2d' : '#3a0a0a')
  })
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      <RoundedBox args={[0.9, 0.28, 0.55]} radius={0.04} position={[0, 0.14, 0]} castShadow>
        <meshStandardMaterial color="#7a6a45" roughness={0.8} />
      </RoundedBox>
      {[-0.28, -0.09, 0.1].map((x) => (
        <mesh key={x} position={[x, 0.18, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.08, 0.5, 16]} />
          <meshStandardMaterial color="#c4a46a" roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0.28, 0.29, 0]}>
        <boxGeometry args={[0.26, 0.04, 0.32]} />
        <meshStandardMaterial color="#111" />
      </mesh>
      <mesh position={[0.28, 0.315, -0.04]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.2, 0.12]} />
        <meshBasicMaterial color="#1f4d2b" />
      </mesh>
      <mesh position={[0.28, 0.32, 0.1]}>
        <sphereGeometry args={[0.025, 12, 12]} />
        <meshBasicMaterial ref={led} color="#ff2d2d" toneMapped={false} />
      </mesh>
      <mesh position={[-0.1, 0.36, 0.2]} rotation={[0, 0, 1.2]}>
        <torusGeometry args={[0.12, 0.012, 6, 20, Math.PI]} />
        <meshStandardMaterial color="#d32f2f" />
      </mesh>
    </group>
  )
}

// ------------------------------------------------------------------ Smoke
export function Smoke({ position = [0, 0, 0] as [number, number, number], size = 1.4 }) {
  const ref = useRef<THREE.Group>(null)
  const puffs = useMemo(
    () => Array.from({ length: 9 }, () => ({ p: [(Math.random() - 0.5) * size, Math.random() * size * 0.5, (Math.random() - 0.5) * size] as [number, number, number], r: 0.35 + Math.random() * 0.45, s: Math.random() * 10 })),
    [size],
  )
  useFrame(({ clock }) => {
    ref.current?.children.forEach((c, i) => {
      const t = clock.elapsedTime * 0.4 + puffs[i].s
      c.position.y = puffs[i].p[1] + Math.sin(t) * 0.08
      c.scale.setScalar(1 + Math.sin(t * 0.7) * 0.06)
    })
  })
  return (
    <group ref={ref} position={position}>
      {puffs.map((p, i) => (
        <mesh key={i} position={p.p}>
          <sphereGeometry args={[p.r, 16, 16]} />
          <meshStandardMaterial color="#d4d4d8" transparent opacity={0.16} depthWrite={false} roughness={1} />
        </mesh>
      ))}
    </group>
  )
}

// ------------------------------------------------------------------ Caixa
export function Crate({ position, size = 0.6 }: { position: [number, number, number]; size?: number }) {
  return (
    <mesh position={[position[0], size / 2, position[2]]} castShadow receiveShadow>
      <boxGeometry args={[size, size, size]} />
      <meshStandardMaterial color="#3b3022" roughness={0.9} />
      <Edges color="#a16207" threshold={15} />
    </mesh>
  )
}

// ------------------------------------------------------------------ Moeda CL$
export function Coin({ position = [0, 0, 0] as [number, number, number], scale = 1, spin = 1 }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * spin
  })
  return (
    <group ref={ref} position={position} scale={scale}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.6, 0.6, 0.12, 48]} />
        <meshStandardMaterial color="#ff8a3d" metalness={0.35} roughness={0.3} emissive="#ff6a13" emissiveIntensity={0.35} />
      </mesh>
      <mesh>
        <torusGeometry args={[0.6, 0.04, 12, 48]} />
        <meshStandardMaterial color="#ffd0a8" metalness={0.3} roughness={0.25} emissive="#ff8a3d" emissiveIntensity={0.25} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[0, 0, 0.065 * s]} rotation={[0, s < 0 ? Math.PI : 0, 0]}>
          <circleGeometry args={[0.42, 6]} />
          <meshStandardMaterial color="#07080a" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
    </group>
  )
}

// ------------------------------------------------------------------ Troféu
export function Trophy({ position = [0, 0, 0] as [number, number, number], scale = 1, color = '#ffb36b' }) {
  const points = useMemo(() => {
    const pts: THREE.Vector2[] = []
    for (let i = 0; i <= 12; i++) {
      const t = i / 12
      pts.push(new THREE.Vector2(0.12 + Math.sin(t * Math.PI * 0.55) * 0.5, t * 0.8))
    }
    return pts
  }, [])
  const ref = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.6
  })
  return (
    <group ref={ref} position={position} scale={scale}>
      <mesh position={[0, 0.08, 0]} castShadow>
        <boxGeometry args={[0.7, 0.16, 0.7]} />
        <meshStandardMaterial color="#1b1e24" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.14, 0.3, 24]} />
        <meshStandardMaterial color={color} metalness={0.35} roughness={0.25} emissive={color} emissiveIntensity={0.22} />
      </mesh>
      <mesh position={[0, 0.45, 0]} castShadow>
        <latheGeometry args={[points, 48]} />
        <meshStandardMaterial color={color} metalness={0.35} roughness={0.22} emissive={color} emissiveIntensity={0.22} side={THREE.DoubleSide} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[0.55 * s, 0.85, 0]} rotation={[0, 0, (Math.PI / 2) * s]}>
          <torusGeometry args={[0.16, 0.03, 10, 24, Math.PI]} />
          <meshStandardMaterial color={color} metalness={0.35} roughness={0.25} emissive={color} emissiveIntensity={0.22} />
        </mesh>
      ))}
    </group>
  )
}
