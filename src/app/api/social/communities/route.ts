import { communities, communityAction } from '@/server/social'
import { readBody, withUser } from '@/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** criar, entrar por código, adicionar amigo ou sair de uma comunidade */
export async function POST(req: Request) {
  const body = await readBody<{ action: string; name: string; code: string; id: number }>(req)
  return withUser(async (user) => {
    communityAction(user.id, body)
    return communities(user.id)
  })
}
