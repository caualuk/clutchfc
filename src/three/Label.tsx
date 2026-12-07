'use client'

/**
 * Rótulo HTML preso a um ponto 3D (substitui o <Html> do drei).
 * O <Html> desmonta sua raiz React de forma síncrona dentro do commit do R3F,
 * o que no React 19 gera "removeChild ... not a child of this node". Aqui a
 * desmontagem é adiada para fora do commit, e a projeção é feita a cada frame.
 */
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

interface LabelProps {
  position?: [number, number, number]
  children: ReactNode
  /** mesmo comportamento do drei: escala com a distância da câmera */
  distanceFactor?: number
  zIndex?: number
  style?: CSSProperties
}

const v = new THREE.Vector3()

export function Label({ position = [0, 0, 0], children, distanceFactor, zIndex = 10, style }: LabelProps) {
  const group = useRef<THREE.Group>(null)
  const { gl, camera, size } = useThree()
  const [el] = useState(() => document.createElement('div'))
  const root = useRef<Root | null>(null)
  const inner = useMemo(
    () => ({ position: 'absolute', transform: 'translate(-50%, -50%)', ...style }) as CSSProperties,
    [style],
  )

  useLayoutEffect(() => {
    const target = gl.domElement.parentNode as HTMLElement | null
    el.style.cssText = `position:absolute;top:0;left:0;pointer-events:none;z-index:${zIndex};will-change:transform;`
    target?.appendChild(el)
    const r = createRoot(el)
    root.current = r
    return () => {
      root.current = null
      // adia para fora do commit do R3F
      setTimeout(() => {
        r.unmount()
        el.remove()
      }, 0)
    }
  }, [gl, el, zIndex])

  useLayoutEffect(() => {
    root.current?.render(<div style={inner}>{children}</div>)
  })

  useFrame(() => {
    const g = group.current
    if (!g) return
    g.getWorldPosition(v)
    const dist = camera.position.distanceTo(v)
    v.project(camera)
    const behind = v.z > 1
    const x = (v.x * 0.5 + 0.5) * size.width
    const y = (-v.y * 0.5 + 0.5) * size.height
    let s = 1
    if (distanceFactor && camera instanceof THREE.PerspectiveCamera) {
      s = distanceFactor / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * dist)
    }
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`
    el.style.display = behind ? 'none' : 'block'
  })

  return <group ref={group} position={position} />
}
