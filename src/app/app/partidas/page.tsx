import type { Metadata } from 'next'
import View from '@/views/app/Partidas'

export const metadata: Metadata = { title: 'Partidas e campeonatos' }

export default function Page() {
  return <View />
}
