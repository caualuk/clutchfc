import 'server-only'
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { cookies, headers } from 'next/headers'
import { db } from './db'
import type { PublicUser } from '@/data/types'

export const SESSION_COOKIE = 'cfc_session'
const SESSION_DAYS = 30
/** link de redefinição de senha vale por */
const RESET_TTL_MS = 30 * 60_000

// ---------------------------------------------------------------- senhas
export function hashPassword(password: string) {
  const salt = randomBytes(16)
  const hash = scryptSync(password, salt, 64)
  return `${salt.toString('hex')}:${hash.toString('hex')}`
}

export function verifyPassword(password: string, stored: string | null) {
  if (!stored) return false
  const [saltHex, hashHex] = stored.split(':')
  const expected = Buffer.from(hashHex, 'hex')
  const actual = scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

/** regra de senha para contas novas e trocas de senha (compartilhada com o cliente) */
export { passwordProblem } from '@/lib/password'

export const validEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 120

// ---------------------------------------------------------------- usuários
export interface UserRow {
  id: number
  name: string
  email: string
  club: string
  pass_hash: string | null
  is_guest: number
}

export const toPublic = (u: UserRow): PublicUser => ({ id: u.id, name: u.name, email: u.email, club: u.club, guest: !!u.is_guest })

export function findUserByEmail(email: string) {
  return db().prepare('SELECT * FROM users WHERE email = ? AND is_bot = 0').get(email.trim().toLowerCase()) as UserRow | undefined
}

export function findUserById(id: number) {
  return db().prepare('SELECT * FROM users WHERE id = ? AND is_bot = 0').get(id) as UserRow | undefined
}

export function createUser(input: { name: string; email: string; club: string; password: string | null; guest?: boolean }) {
  const res = db()
    .prepare('INSERT INTO users (name, email, club, pass_hash, is_guest, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(input.name, input.email.toLowerCase(), input.club, input.password ? hashPassword(input.password) : null, input.guest ? 1 : 0, Date.now())
  return Number(res.lastInsertRowid)
}

// ---------------------------------------------------------------- sessões
/** cria a sessão e grava o cookie httpOnly */
export async function startSession(userId: number) {
  const token = randomBytes(32).toString('base64url')
  const expires = Date.now() + SESSION_DAYS * 86400_000
  db().prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expires)
  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(expires),
  })
}

export async function endSession() {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (token) db().prepare('DELETE FROM sessions WHERE token = ?').run(token)
  jar.delete(SESSION_COOKIE)
}

export async function sessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null
}

/** encerra as sessões do usuário (todas, ou todas menos a atual) */
export function endSessionsOf(userId: number, keepToken: string | null = null) {
  if (keepToken) db().prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(userId, keepToken)
  else db().prepare('DELETE FROM sessions WHERE user_id = ?').run(userId)
}

export function sessionCount(userId: number) {
  return (db().prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ? AND expires_at > ?').get(userId, Date.now()) as { n: number }).n
}

/** usuário da requisição atual (ou null) */
export async function currentUser(): Promise<PublicUser | null> {
  const token = await sessionToken()
  if (!token) return null
  const row = db()
    .prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?')
    .get(token, Date.now()) as UserRow | undefined
  return row ? toPublic(row) : null
}

// ---------------------------------------------------------------- limite de tentativas
const attempts = new Map<string, { n: number; until: number }>()
const WINDOW_MS = 15 * 60_000

export async function clientIp() {
  const h = await headers()
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'local'
}

/** segundos até poder tentar de novo, ou 0 */
export function blockedFor(key: string, max: number) {
  const a = attempts.get(key)
  if (!a || a.until < Date.now()) return 0
  return a.n >= max ? Math.ceil((a.until - Date.now()) / 1000) : 0
}

export function recordAttempt(key: string) {
  const a = attempts.get(key)
  if (!a || a.until < Date.now()) attempts.set(key, { n: 1, until: Date.now() + WINDOW_MS })
  else a.n++
}

export const clearAttempts = (key: string) => attempts.delete(key)

// ---------------------------------------------------------------- redefinição de senha
const sha = (s: string) => createHash('sha256').update(s).digest('hex')

/** cria um token de uso único (guardamos só o hash) */
export function createResetToken(userId: number) {
  const token = randomBytes(32).toString('base64url')
  const d = db()
  d.prepare('DELETE FROM password_resets WHERE user_id = ? OR expires_at < ?').run(userId, Date.now())
  d.prepare('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(sha(token), userId, Date.now() + RESET_TTL_MS)
  return token
}

/** id do usuário dono de um token válido (sem consumir) */
export function resetTokenUser(token: string) {
  const row = db()
    .prepare('SELECT user_id FROM password_resets WHERE token_hash = ? AND used = 0 AND expires_at > ?')
    .get(sha(token), Date.now()) as { user_id: number } | undefined
  return row?.user_id ?? null
}

export function consumeResetToken(token: string) {
  db().prepare('UPDATE password_resets SET used = 1 WHERE token_hash = ?').run(sha(token))
}

export function setPassword(userId: number, password: string) {
  db().prepare('UPDATE users SET pass_hash = ?, is_guest = 0 WHERE id = ?').run(hashPassword(password), userId)
}
