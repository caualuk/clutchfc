'use client'

/**
 * Bomb B no layout do B da Mirage (versão esquemática, low-poly):
 * prédios dos apartamentos ao fundo com a saída do "apps", escada à direita,
 * porta e janela do market à esquerda, entrada do short/arco embaixo e a
 * zona de plant quadrada com a caixa e o banco no centro.
 */
import { Label } from './Label'
import { Crate } from './models'

/** centro do site no mapa */
export const SITE_B: [number, number] = [2.85, -4.95]
/** onde a C4 fica plantada (ao lado da caixa do default) */
export const PLANT_B: [number, number, number] = [SITE_B[0] - 0.05, 0, SITE_B[1] + 0.2]

const STONE = '#26332f'
const BUILDING = '#5c4a40'
const BUILDING_TOP = '#7a6152'
const FLOOR = '#3a4744'

function Block({ x, z, w, d, h, color = STONE, top }: { x: number; z: number; w: number; d: number; h: number; color?: string; top?: string }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
      {top && (
        <mesh position={[0, h + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[w, d]} />
          <meshStandardMaterial color={top} roughness={0.9} />
        </mesh>
      )}
    </group>
  )
}

function Outline({ x, z, w, d, color, opacity = 0.7, y = 0.02 }: { x: number; z: number; w: number; d: number; color: string; opacity?: number; y?: number }) {
  return (
    <lineLoop position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[new Float32Array([-w / 2, -d / 2, 0, w / 2, -d / 2, 0, w / 2, d / 2, 0, -w / 2, d / 2, 0]), 3]} />
      </bufferGeometry>
      <lineBasicMaterial color={color} transparent opacity={opacity} />
    </lineLoop>
  )
}

export function SiteB() {
  const [cx, cz] = SITE_B
  return (
    <group position={[cx, 0, cz]}>
      {/* piso do site */}
      <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.5, 3.3]} />
        <meshStandardMaterial color={FLOOR} roughness={0.95} />
      </mesh>

      {/* apartamentos: fachadas ao fundo, com a saída do apps no canto direito */}
      <Block x={-0.75} z={-1.55} w={2.1} d={0.35} h={0.95} color={BUILDING} top={BUILDING_TOP} />
      <Block x={0.55} z={-1.45} w={0.5} d={0.15} h={0.55} color={BUILDING} />
      {/* corredor do apps */}
      <mesh position={[1.15, 0.009, -1.95]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.6, 1]} />
        <meshStandardMaterial color="#2c3634" roughness={0.95} />
      </mesh>
      <Block x={0.82} z={-1.95} w={0.12} d={1} h={0.95} color={BUILDING} top={BUILDING_TOP} />
      <Block x={1.5} z={-1.75} w={0.12} d={1.4} h={0.95} color={BUILDING} top={BUILDING_TOP} />

      {/* escada que desce do apps pelo lado direito */}
      {[0, 1, 2, 3, 4].map((i) => (
        <Block key={i} x={1.42} z={-0.95 + i * 0.22} w={0.4} d={0.22} h={0.3 - i * 0.06} color="#33403c" top="#3f4d49" />
      ))}
      <Block x={1.68} z={0.3} w={0.12} d={2.3} h={0.6} />

      {/* lado esquerdo: parede com a porta e a janela do market */}
      <Block x={-1.7} z={-1.05} w={0.14} d={0.7} h={0.8} color={BUILDING} />
      {/* janela do market (parede baixa) */}
      <Block x={-1.7} z={-0.45} w={0.14} d={0.5} h={0.32} color={BUILDING} />
      <Block x={-1.7} z={-0.45} w={0.14} d={0.5} h={0.08} color={BUILDING} />
      {/* porta do market (vão) e o resto da parede */}
      <Block x={-1.7} z={0.75} w={0.14} d={1} h={0.8} color={BUILDING} />
      <Outline x={-1.98} z={0.02} w={0.4} d={0.45} color="#ffffff" opacity={0.25} />

      {/* fundo do site (lado do CT/short): arco e entrada do short */}
      <Block x={0.65} z={1.6} w={2.1} d={0.14} h={0.55} />
      <Block x={-1.35} z={1.6} w={0.6} d={0.14} h={0.55} />
      {/* pilares do arco */}
      <Block x={-0.85} z={1.45} w={0.14} d={0.14} h={0.75} color="#33403c" />
      <Block x={-0.35} z={1.45} w={0.14} d={0.14} h={0.75} color="#33403c" />

      {/* zona de plant quadrada (como no radar) */}
      <mesh position={[-0.35, 0.013, -0.3]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.25, 1.25]} />
        <meshBasicMaterial color="#FF6A13" transparent opacity={0.12} />
      </mesh>
      <Outline x={-0.35} z={-0.3} w={1.25} d={1.25} color="#FF6A13" opacity={0.8} />
      <Outline x={-0.35} z={-0.3} w={1.1} d={1.1} color="#FF6A13" opacity={0.3} />

      {/* caixa do default no centro do plant */}
      <Crate position={[-0.35, 0, -0.3]} size={0.5} />
      <Crate position={[-0.35, 0.5, -0.3]} size={0.32} />
      {/* banco encostado nos apartamentos */}
      <Block x={-1.05} z={-1.15} w={0.75} d={0.18} h={0.18} color="#4b3b31" top="#6b5546" />
      {/* caixas do canto (lado da escada) e perto do short */}
      <Crate position={[0.95, 0, 0.75]} size={0.45} />
      <Crate position={[0.6, 0, 1.15]} size={0.35} />
      <Crate position={[-1.35, 0, 1.1]} size={0.4} />

      <Label position={[-0.35, 1.25, -0.3]} distanceFactor={6} zIndex={1} style={{ pointerEvents: 'none' }}>
        <span className="font-display text-[110px] leading-none font-black text-[#FFC21A] drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)] select-none">B</span>
      </Label>
    </group>
  )
}
