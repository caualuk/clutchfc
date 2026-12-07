'use client'

import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import clsx from 'clsx'

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Câmera que segue o mouse levemente (parallax) e pode receber um alvo animado. */
function CameraRig({ position, lookAt, parallax }: { position: [number, number, number]; lookAt: [number, number, number]; parallax: number }) {
  const { camera, pointer } = useThree()
  const base = useRef(new THREE.Vector3(...position))
  const look = useRef(new THREE.Vector3(...lookAt))
  const curLook = useRef(new THREE.Vector3(...lookAt))
  useEffect(() => {
    base.current.set(...position)
    look.current.set(...lookAt)
  }, [position, lookAt])
  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.02, dt)
    const target = base.current.clone().add(new THREE.Vector3(pointer.x * parallax, pointer.y * parallax * 0.5, 0))
    camera.position.lerp(target, k)
    curLook.current.lerp(look.current, k)
    camera.lookAt(curLook.current)
  })
  return null
}

interface StageProps {
  children: ReactNode
  className?: string
  camera?: [number, number, number]
  lookAt?: [number, number, number]
  fov?: number
  parallax?: number
  orbit?: boolean
  fog?: boolean
}

export function Stage({ children, className, camera = [0, 11, 11], lookAt = [0, 0, 0.5], fov = 38, parallax = 0.8, orbit = false, fog = true }: StageProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  // o WebGL só existe no navegador: o canvas monta depois da hidratação
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  // pausa o render quando o canvas sai da tela (economiza GPU/bateria)
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '120px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div ref={wrap} className={clsx(className)}>
      {mounted && (
      <Canvas
        shadows
        dpr={[1, 1.75]}
        frameloop={visible ? 'always' : 'never'}
        camera={{ position: camera, fov }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        {fog && <fog attach="fog" args={['#07080a', 14, 30]} />}
        <ambientLight intensity={0.55} />
        <hemisphereLight args={['#ffd9c2', '#0b1411', 0.5]} />
        <directionalLight
          position={[6, 12, 6]}
          intensity={1.5}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-9}
          shadow-camera-right={9}
          shadow-camera-top={9}
          shadow-camera-bottom={-9}
        />
        <pointLight position={[-4, 3, -5]} intensity={18} color="#ff6a13" distance={12} />
        <pointLight position={[4, 3, 5]} intensity={8} color="#22d3ee" distance={10} />
        <Suspense fallback={null}>{children}</Suspense>
        {orbit ? (
          <OrbitControls
            target={lookAt}
            enablePan={false}
            minDistance={9}
            maxDistance={26}
            maxPolarAngle={Math.PI / 2.4}
            minPolarAngle={Math.PI / 8}
            enableDamping
          />
        ) : (
          <CameraRig position={camera} lookAt={lookAt} parallax={prefersReducedMotion() ? 0 : parallax} />
        )}
      </Canvas>
      )}
    </div>
  )
}
