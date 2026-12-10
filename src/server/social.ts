import 'server-only'
import { randomBytes } from 'node:crypto'
import { db } from './db'
import { engine, GameError, getTeam } from './engine'
import { lineupScore } from '@/data/rules'
import { FORMATIONS } from '@/data/game'
import type { Community, FriendsPayload, Profile, Relation, SocialUser } from '@/data/types'

/** Amigos, comunidades e perfis públicos dos técnicos. */

interface UserRow {
  id: number
  name: string
  club: string
  is_bot: number
  created_at: number
}

const pair = (x: number, y: number) => (x < y ? [x, y] : [y, x]) as [number, number]
const lineupIds = (l: Record<string, string | null>) => Object.values(l).filter(Boolean) as string[]

async function toSocial(rows: UserRow[]): Promise<SocialUser[]> {
  const e = await engine()
  const live = e.world.phase === 'aovivo'
  return rows.map((u) => {
    const t = getTeam(u.id)
    const last = t.history[t.history.length - 1]
    return {
      userId: u.id,
      name: u.name,
      club: u.club,
      total: t.total,
      partial: live ? lineupScore(lineupIds(t.lineup), t.captainId, e.world.points) : 0,
      lastPts: last ? last.pts : null,
      bot: !!u.is_bot,
    }
  })
}

const userRow = (id: number) => db().prepare('SELECT id, name, club, is_bot, created_at FROM users WHERE id = ?').get(id) as UserRow | undefined

function relation(me: number, other: number): Relation {
  if (me === other) return 'me'
  const [a, b] = pair(me, other)
  const r = db().prepare('SELECT requester, status FROM friendships WHERE a = ? AND b = ?').get(a, b) as { requester: number; status: string } | undefined
  if (!r) return 'none'
  if (r.status === 'accepted') return 'friend'
  return r.requester === me ? 'outgoing' : 'incoming'
}

const byScore = (x: SocialUser, y: SocialUser) => y.total + y.partial - (x.total + x.partial)

// ---------------------------------------------------------------- amigos
export async function friends(me: number): Promise<FriendsPayload> {
  const rows = db()
    .prepare(
      `SELECT u.id, u.name, u.club, u.is_bot, u.created_at, f.status, f.requester FROM friendships f
       JOIN users u ON u.id = CASE WHEN f.a = ? THEN f.b ELSE f.a END
       WHERE f.a = ? OR f.b = ?`,
    )
    .all(me, me, me) as unknown as (UserRow & { status: string; requester: number })[]
  const pick = (fn: (r: (typeof rows)[number]) => boolean) => toSocial(rows.filter(fn))
  const [list, incoming, outgoing] = await Promise.all([
    pick((r) => r.status === 'accepted'),
    pick((r) => r.status === 'pending' && r.requester !== me),
    pick((r) => r.status === 'pending' && r.requester === me),
  ])
  return { friends: list.sort(byScore), incoming, outgoing }
}

export async function searchUsers(me: number, q: string) {
  const term = q.trim().toLowerCase()
  if (term.length < 2) return []
  const like = `%${term.replace(/[%_]/g, '')}%`
  const rows = db()
    .prepare(
      `SELECT id, name, club, is_bot, created_at FROM users
       WHERE id != ? AND is_guest = 0 AND (lower(name) LIKE ? OR lower(club) LIKE ?)
       ORDER BY is_bot, club LIMIT 20`,
    )
    .all(me, like, like) as unknown as UserRow[]
  const list = await toSocial(rows)
  return list.map((u) => ({ ...u, relation: relation(me, u.userId) }))
}

export function friendAction(me: number, action: string, other: number) {
  const u = userRow(other)
  if (!u || other === me) throw new GameError('Técnico não encontrado.')
  const [a, b] = pair(me, other)
  const rel = relation(me, other)
  const d = db()
  if (action === 'request') {
    if (rel === 'friend') throw new GameError('Vocês já são amigos.')
    if (rel === 'outgoing') throw new GameError('Pedido já enviado.')
    // pedido cruzado vira amizade; bots aceitam na hora
    if (rel === 'incoming' || u.is_bot) {
      d.prepare(
        `INSERT INTO friendships (a, b, requester, status, created_at) VALUES (?, ?, ?, 'accepted', ?)
         ON CONFLICT(a, b) DO UPDATE SET status = 'accepted'`,
      ).run(a, b, me, Date.now())
    } else {
      d.prepare(`INSERT INTO friendships (a, b, requester, status, created_at) VALUES (?, ?, ?, 'pending', ?)`).run(a, b, me, Date.now())
    }
  } else if (action === 'accept') {
    if (rel !== 'incoming') throw new GameError('Não há pedido desse técnico.')
    d.prepare(`UPDATE friendships SET status = 'accepted' WHERE a = ? AND b = ?`).run(a, b)
  } else if (action === 'decline' || action === 'remove' || action === 'cancel') {
    d.prepare('DELETE FROM friendships WHERE a = ? AND b = ?').run(a, b)
  } else throw new GameError('Ação inválida.')
}

// ---------------------------------------------------------------- comunidades
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function newCode() {
  const bytes = randomBytes(6)
  return Array.from(bytes, (x) => CODE_CHARS[x % CODE_CHARS.length]).join('')
}

export async function communities(me: number): Promise<Community[]> {
  const list = db()
    .prepare(
      `SELECT c.* FROM communities c JOIN community_members m ON m.community_id = c.id
       WHERE m.user_id = ? ORDER BY c.created_at`,
    )
    .all(me) as unknown as { id: number; name: string; code: string; owner_id: number; created_at: number }[]
  return Promise.all(
    list.map(async (c) => {
      const rows = db()
        .prepare(
          `SELECT u.id, u.name, u.club, u.is_bot, u.created_at FROM community_members m
           JOIN users u ON u.id = m.user_id WHERE m.community_id = ?`,
        )
        .all(c.id) as unknown as UserRow[]
      const members = (await toSocial(rows)).sort(byScore)
      return { id: c.id, name: c.name, code: c.code, ownerId: c.owner_id, createdAt: c.created_at, members }
    }),
  )
}

export function communityAction(me: number, body: { action?: string; name?: string; code?: string; id?: number }) {
  const d = db()
  if (body.action === 'create') {
    const name = (body.name ?? '').trim().replace(/\s+/g, ' ')
    if (name.length < 3 || name.length > 40) throw new GameError('O nome precisa ter entre 3 e 40 caracteres.')
    const owned = d.prepare('SELECT COUNT(*) AS n FROM communities WHERE owner_id = ?').get(me) as { n: number }
    if (owned.n >= 10) throw new GameError('Limite de 10 comunidades criadas.')
    let code = newCode()
    while (d.prepare('SELECT 1 FROM communities WHERE code = ?').get(code)) code = newCode()
    const res = d.prepare('INSERT INTO communities (name, code, owner_id, created_at) VALUES (?, ?, ?, ?)').run(name, code, me, Date.now())
    d.prepare('INSERT INTO community_members (community_id, user_id, joined_at) VALUES (?, ?, ?)').run(Number(res.lastInsertRowid), me, Date.now())
    return
  }
  if (body.action === 'join') {
    const code = (body.code ?? '').trim().toUpperCase()
    const c = d.prepare('SELECT id FROM communities WHERE code = ?').get(code) as { id: number } | undefined
    if (!c) throw new GameError('Código de convite inválido.')
    const n = d.prepare('SELECT COUNT(*) AS n FROM community_members WHERE community_id = ?').get(c.id) as { n: number }
    if (n.n >= 100) throw new GameError('Esta comunidade está cheia (100 técnicos).')
    d.prepare('INSERT OR IGNORE INTO community_members (community_id, user_id, joined_at) VALUES (?, ?, ?)').run(c.id, me, Date.now())
    return
  }
  if (body.action === 'invite') {
    // adiciona um amigo direto (só amigos aceitos)
    const other = Number(body.code)
    const c = d.prepare('SELECT 1 FROM community_members WHERE community_id = ? AND user_id = ?').get(body.id ?? -1, me)
    if (!c) throw new GameError('Você não participa dessa comunidade.')
    if (relation(me, other) !== 'friend') throw new GameError('Só é possível adicionar amigos.')
    d.prepare('INSERT OR IGNORE INTO community_members (community_id, user_id, joined_at) VALUES (?, ?, ?)').run(body.id!, other, Date.now())
    return
  }
  if (body.action === 'leave') {
    const c = d.prepare('SELECT owner_id FROM communities WHERE id = ?').get(body.id ?? -1) as { owner_id: number } | undefined
    if (!c) throw new GameError('Comunidade não encontrada.')
    // o dono que sai apaga a comunidade
    if (c.owner_id === me) d.prepare('DELETE FROM communities WHERE id = ?').run(body.id!)
    else d.prepare('DELETE FROM community_members WHERE community_id = ? AND user_id = ?').run(body.id!, me)
    return
  }
  throw new GameError('Ação inválida.')
}

// ---------------------------------------------------------------- perfil
export async function profile(me: number, id: number): Promise<Profile | null> {
  const u = userRow(id)
  if (!u) return null
  const e = await engine()
  const [social] = await toSocial([u])
  const t = getTeam(id)
  const rel = relation(me, id)
  // como no Cartola: a escalação dos outros só aparece com o mercado fechado (evita cópia)
  const hidden = rel !== 'me' && e.world.phase === 'aberto'
  const formation = FORMATIONS.find((f) => f.id === t.formationId) ?? FORMATIONS[0]
  const ranking = e.league(null)
  const pos = ranking.findIndex((r) => r.userId === id) + 1
  const friendCount = (db().prepare(`SELECT COUNT(*) AS n FROM friendships WHERE status = 'accepted' AND (a = ? OR b = ?)`).get(id, id) as { n: number }).n
  const history = t.history
  return {
    ...social,
    since: u.created_at,
    relation: rel,
    position: pos || null,
    friendCount,
    history,
    best: history.length ? Math.max(...history.map((h) => h.pts)) : null,
    avg: history.length ? history.reduce((s, h) => s + h.pts, 0) / history.length : null,
    lineup: hidden
      ? null
      : {
          formationId: formation.id,
          formationName: formation.name,
          captainId: t.captainId,
          slots: formation.slots.map((s) => ({ key: s.key, role: s.role, playerId: t.lineup[s.key] ?? null })),
        },
  }
}
