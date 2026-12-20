import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './security.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const databasePath = process.env.DB_PATH || path.join(root, 'data/mogao.db');
if (databasePath !== ':memory:') fs.mkdirSync(path.dirname(databasePath), { recursive: true });

export const db = new DatabaseSync(databasePath);
db.exec('PRAGMA foreign_keys = ON;');
if (databasePath !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    membership_status TEXT NOT NULL DEFAULT 'free' CHECK (membership_status IN ('free', 'active', 'expired')),
    membership_plan TEXT NOT NULL DEFAULT 'free',
    membership_expires_at TEXT,
    daily_quota_override INTEGER CHECK (daily_quota_override IS NULL OR daily_quota_override >= 0),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS history (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tool_type TEXT NOT NULL CHECK (tool_type IN ('quality', 'polish', 'character', 'synopsis')),
    title TEXT NOT NULL,
    input_json TEXT NOT NULL,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_history_user_created ON history(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_history_user_type ON history(user_id, tool_type, created_at DESC);

  CREATE TABLE IF NOT EXISTS daily_quotas (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    quota_date TEXT NOT NULL,
    used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
    quota_limit INTEGER NOT NULL DEFAULT 2 CHECK (quota_limit >= 0),
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, quota_date)
  );

  CREATE TABLE IF NOT EXISTS membership_orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_code TEXT NOT NULL,
    period_months INTEGER NOT NULL,
    amount_fen INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'cancelled')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_orders_user_created ON membership_orders(user_id, created_at DESC);
`);

export function serializeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    membership: {
      status: row.membership_status,
      plan: row.membership_plan,
      expiresAt: row.membership_expires_at,
    },
    createdAt: row.created_at,
  };
}

export function seedDatabase() {
  const now = new Date().toISOString();
  const demoId = 'user_demo';
  db.prepare(`
    INSERT OR IGNORE INTO users
      (id, email, display_name, password_hash, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(demoId, 'demo@mogao.cn', '纸上来客', hashPassword('Demo123456'), now, now);
}

seedDatabase();
