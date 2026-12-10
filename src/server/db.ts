import 'server-only'
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'

/** Banco SQLite nativo do Node (node:sqlite) — arquivo em ./data/clutchfc.db */
const g = globalThis as unknown as { __cfcDb?: DatabaseSync }

export function db(): DatabaseSync {
  if (g.__cfcDb) return g.__cfcDb
  const dir = path.join(process.cwd(), 'data')
  fs.mkdirSync(dir, { recursive: true })
  const d = new DatabaseSync(path.join(dir, 'clutchfc.db'))
  d.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      club TEXT NOT NULL,
      pass_hash TEXT,
      is_bot INTEGER NOT NULL DEFAULT 0,
      is_guest INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS teams (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      formation_id TEXT NOT NULL,
      lineup TEXT NOT NULL,
      captain_id TEXT,
      cash REAL NOT NULL,
      total REAL NOT NULL DEFAULT 0,
      history TEXT NOT NULL DEFAULT '[]'
    );
    CREATE TABLE IF NOT EXISTS player_rounds (
      rodada INTEGER NOT NULL,
      player_id TEXT NOT NULL,
      pts REAL NOT NULL,
      PRIMARY KEY (rodada, player_id)
    );
    CREATE TABLE IF NOT EXISTS friendships (
      a INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      b INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      requester INTEGER NOT NULL,
      status TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (a, b),
      CHECK (a < b)
    );
    CREATE TABLE IF NOT EXISTS communities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS community_members (
      community_id INTEGER NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      joined_at INTEGER NOT NULL,
      PRIMARY KEY (community_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS real_stats (
      ps_match_id INTEGER PRIMARY KEY,
      source TEXT NOT NULL,
      data TEXT NOT NULL,
      final INTEGER NOT NULL DEFAULT 0,
      fetched_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS password_resets (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS kv (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `)
  g.__cfcDb = d
  return d
}

export function kvGet<T>(key: string): T | null {
  const row = db().prepare('SELECT value FROM kv WHERE key = ?').get(key) as { value: string } | undefined
  return row ? (JSON.parse(row.value) as T) : null
}

export function kvSet(key: string, value: unknown) {
  db().prepare('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value))
}
