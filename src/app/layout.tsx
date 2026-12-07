import type { Metadata, Viewport } from 'next'
import { Inter, JetBrains_Mono, Montserrat } from 'next/font/google'
import { PLAYERS, TEAMS, catalogSource } from '@/data/game'
import { engine } from '@/server/engine'
import { CatalogProvider } from '@/store/CatalogProvider'
import { SmoothScroll } from '@/lib/SmoothScroll'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const montserrat = Montserrat({ subsets: ['latin'], weight: ['700', '800', '900'], variable: '--font-montserrat' })
const jetbrains = JetBrains_Mono({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-jetbrains' })

export const metadata: Metadata = {
  title: { default: 'Clutch FC — Fantasy de CS2', template: '%s · Clutch FC' },
  description: 'O fantasy game de Counter-Strike 2: escale seu five, escolha o capitão e pontue a cada round em tempo real.',
}

export const viewport: Viewport = { themeColor: '#07080A' }

export const dynamic = 'force-dynamic'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await engine() // garante catálogo carregado (PandaScore ou demonstração)
  const catalog = { source: catalogSource(), teams: [...TEAMS], players: [...PLAYERS] }
  return (
    <html lang="pt-BR" className={`${inter.variable} ${montserrat.variable} ${jetbrains.variable}`}>
      <body>
        <CatalogProvider catalog={catalog}>
          <SmoothScroll>{children}</SmoothScroll>
        </CatalogProvider>
      </body>
    </html>
  )
}
