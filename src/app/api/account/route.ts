import { endSession } from '@/server/auth'
import { accountInfo, deleteAccount, updateProfile } from '@/server/account'
import { readBody, withUser } from '@/server/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  return withUser(async (u) => accountInfo(u.id))
}

/** nome e clube */
export async function PATCH(req: Request) {
  const body = await readBody<{ name: string; club: string }>(req)
  return withUser(async (u) => updateProfile(u.id, body))
}

/** exclui a conta (pede a senha e a palavra EXCLUIR) */
export async function DELETE(req: Request) {
  const body = await readBody<{ password: string; confirm: string }>(req)
  return withUser(async (u) => {
    deleteAccount(u.id, body)
    await endSession()
    return { ok: true }
  })
}
