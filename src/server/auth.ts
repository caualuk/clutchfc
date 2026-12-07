import 'server-only'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { db } from './db'
import type { PublicUser } from '@/data/types'

export const SESSION_COOKIE = 'cfc_session'
const SESSION_DAYS = 30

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

interface UserRow {
  id: number
  name: string
  email: string
  club: string
  pass_hash: string | null
  is_guest: number
}

export const toPublic = (u: UserRow): PublicUser => ({ id: u.id, name: u.name, email: u.email, club: u.club, guest: !!u.is_guest })

export function findUserByEmail(email: string) {
  return db().prepare('SELECT * FROM users WHERE email = ? AND is_bot = 0').get(email.toLowerCase()) as UserRow | undefined
}

export function createUser(input: { name: string; email: string; club: string; password: string | null; guest?: boolean }) {
  const res = db()
    .prepare('INSERT INTO users (name, email, club, pass_hash, is_guest, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(input.name, input.email.toLowerCase(), input.club, input.password ? hashPassword(input.password) : null, input.guest ? 1 : 0, Date.now())
  return Number(res.lastInsertRowid)
}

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

/** usuário da requisição atual (ou null) */
export async function currentUser(): Promise<PublicUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  if (!token) return null
  const row = db()
    .prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?')
    .get(token, Date.now()) as UserRow | undefined
  return row ? toPublic(row) : null
}
