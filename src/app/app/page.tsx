import type { Metadata } from 'next'
import View from '@/views/app/Dashboard'

export const metadata: Metadata = { title: 'Início' }

export default function Page() {
  return <View />
}
