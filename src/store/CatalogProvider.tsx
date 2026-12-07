'use client'

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { setCatalog, type Catalog } from '@/data/game'

/**
 * Recebe o catálogo (times/jogadores reais ou de demonstração) já resolvido no servidor
 * e o registra no cliente antes do primeiro render — SSR e hidratação usam os mesmos dados.
 */
const Ctx = createContext<{ version: number; source: Catalog['source']; bump: () => void }>({ version: 0, source: 'demo', bump: () => {} })

export function CatalogProvider({ catalog, children }: { catalog: Pick<Catalog, 'teams' | 'players' | 'source'>; children: ReactNode }) {
  const [version, setVersion] = useState(() => {
    setCatalog(catalog)
    return 1
  })
  const [source] = useState(catalog.source)
  const bump = useCallback(() => setVersion((v) => v + 1), [])
  return <Ctx.Provider value={{ version, source, bump }}>{children}</Ctx.Provider>
}

export const useCatalog = () => useContext(Ctx)
