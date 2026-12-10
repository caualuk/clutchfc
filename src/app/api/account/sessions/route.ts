import { logoutOthers } from '@/server/account'
import { withUser } from '@/server/http'

export const runtime = 'nodejs'

/** sai de todos os outros aparelhos */
export async function DELETE() {
  return withUser((u) => logoutOthers(u.id))
}
