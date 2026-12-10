import type { Metadata } from 'next'
import View from '@/views/app/Amigos'

export const metadata: Metadata = { title: 'Amigos' }

export default function Page() {
  return <View />
}
