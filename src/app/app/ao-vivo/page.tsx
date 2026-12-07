import type { Metadata } from 'next'
import View from '@/views/app/AoVivo'

export const metadata: Metadata = { title: 'Ao vivo' }

export default function Page() {
  return <View />
}
