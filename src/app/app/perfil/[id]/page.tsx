import type { Metadata } from 'next'
import View from '@/views/app/Perfil'

export const metadata: Metadata = { title: 'Perfil' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <View id={id} />
}
