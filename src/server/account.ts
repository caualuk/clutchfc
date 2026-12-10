import 'server-only'
import { db } from './db'
import { GameError } from './engine'
import { endSessionsOf, findUserByEmail, findUserById, passwordProblem, sessionCount, sessionToken, setPassword, toPublic, validEmail, verifyPassword } from './auth'

/** Configurações da conta do técnico logado. */

function user(id: number) {
  const u = findUserById(id)
  if (!u) throw new GameError('Conta não encontrada.')
  return u
}

/** convidado não tem senha: ações sensíveis pedem a senha só de quem tem */
function checkPassword(id: number, password: unknown) {
  const u = user(id)
  if (u.is_guest) return u
  if (!verifyPassword(String(password ?? ''), u.pass_hash)) throw new GameError('Senha atual incorreta.')
  return u
}

export function accountInfo(id: number) {
  const u = db().prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as Parameters<typeof toPublic>[0] & { created_at: number }
  return { user: toPublic(u), createdAt: u.created_at, sessions: sessionCount(id) }
}

export function updateProfile(id: number, body: { name?: unknown; club?: unknown }) {
  const name = String(body.name ?? '').trim().replace(/\s+/g, ' ')
  const club = String(body.club ?? '').trim().replace(/\s+/g, ' ')
  if (name.length < 2 || name.length > 40) throw new GameError('O nome precisa ter entre 2 e 40 caracteres.')
  if (club.length < 2 || club.length > 40) throw new GameError('O nome do clube precisa ter entre 2 e 40 caracteres.')
  db().prepare('UPDATE users SET name = ?, club = ? WHERE id = ?').run(name, club, id)
  return accountInfo(id)
}

export function changeEmail(id: number, body: { email?: unknown; password?: unknown }) {
  const u = user(id)
  if (u.is_guest) throw new GameError('Convidados criam a conta completa primeiro.')
  checkPassword(id, body.password)
  const email = String(body.email ?? '').trim().toLowerCase()
  if (!validEmail(email)) throw new GameError('Digite um e-mail válido.')
  const other = findUserByEmail(email)
  if (other && other.id !== id) throw new GameError('Já existe uma conta com esse e-mail.')
  db().prepare('UPDATE users SET email = ? WHERE id = ?').run(email, id)
  return accountInfo(id)
}

/** troca a senha e encerra as outras sessões (mantém o aparelho atual) */
export async function changePassword(id: number, body: { current?: unknown; next?: unknown }) {
  const u = user(id)
  if (u.is_guest) throw new GameError('Convidados criam a conta completa primeiro.')
  checkPassword(id, body.current)
  const next = String(body.next ?? '')
  const problem = passwordProblem(next)
  if (problem) throw new GameError(problem)
  if (verifyPassword(next, u.pass_hash)) throw new GameError('A nova senha precisa ser diferente da atual.')
  setPassword(id, next)
  endSessionsOf(id, await sessionToken())
  return accountInfo(id)
}

/** sai de todos os outros aparelhos */
export async function logoutOthers(id: number) {
  endSessionsOf(id, await sessionToken())
  return accountInfo(id)
}

/** convidado vira conta completa, mantendo time, pontos e amigos */
export function upgradeGuest(id: number, body: { email?: unknown; password?: unknown; name?: unknown; club?: unknown }) {
  const u = user(id)
  if (!u.is_guest) throw new GameError('Sua conta já é completa.')
  const email = String(body.email ?? '').trim().toLowerCase()
  if (!validEmail(email)) throw new GameError('Digite um e-mail válido.')
  if (findUserByEmail(email)) throw new GameError('Já existe uma conta com esse e-mail.')
  const problem = passwordProblem(String(body.password ?? ''))
  if (problem) throw new GameError(problem)
  const name = String(body.name ?? '').trim().replace(/\s+/g, ' ') || u.name
  const club = String(body.club ?? '').trim().replace(/\s+/g, ' ') || u.club
  if (name.length > 40 || club.length > 40) throw new GameError('Nome e clube têm no máximo 40 caracteres.')
  db().prepare('UPDATE users SET email = ?, name = ?, club = ? WHERE id = ?').run(email, name, club, id)
  setPassword(id, String(body.password))
  return accountInfo(id)
}

/** exclui a conta e tudo dela (time, sessões, amizades, comunidades criadas) */
export function deleteAccount(id: number, body: { password?: unknown; confirm?: unknown }) {
  checkPassword(id, body.password)
  if (String(body.confirm ?? '').trim().toUpperCase() !== 'EXCLUIR') throw new GameError('Digite EXCLUIR para confirmar.')
  const d = db()
  d.exec('PRAGMA foreign_keys = ON')
  d.prepare('DELETE FROM users WHERE id = ? AND is_bot = 0').run(id)
}

/** números reais da plataforma (tela de login) */
export async function platformStats() {
  const { engine } = await import('./engine')
  const { PLAYERS, TEAMS } = await import('@/data/game')
  await engine()
  const coaches = (db().prepare('SELECT COUNT(*) AS n FROM users WHERE is_bot = 0 AND is_guest = 0').get() as { n: number }).n
  return { coaches, players: PLAYERS.length, teams: TEAMS.length }
}
