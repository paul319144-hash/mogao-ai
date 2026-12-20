import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from './db.js';
import { optionalAuth, requireAuth } from './auth.js';
import { plans } from './plans.js';

export class QuotaExhaustedError extends Error {}

export function quotaDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function membershipState(user) {
  const active = user.membership_status === 'active' && user.membership_plan !== 'free' && user.membership_expires_at && new Date(user.membership_expires_at) > new Date();
  const code = active && plans[user.membership_plan] ? user.membership_plan : 'free';
  return {
    active,
    code,
    name: plans[code].name,
    expiresAt: active ? user.membership_expires_at : null,
  };
}

function quotaLimit(user) {
  const membership = membershipState(user);
  if (!membership.active) return plans.free.dailyQuota;
  if (user.daily_quota_override !== null && user.daily_quota_override !== undefined) return user.daily_quota_override;
  return plans[membership.code].dailyQuota;
}

export function getQuota(user) {
  const date = quotaDate();
  const limit = quotaLimit(user);
  const row = db.prepare('SELECT * FROM daily_quotas WHERE user_id = ? AND quota_date = ?').get(user.id, date);
  const used = row?.used_count || 0;
  return {
    date, limit, used, remaining: Math.max(0, limit - used),
    resetLabel: '每日 00:00（北京时间）恢复',
    membership: membershipState(user),
  };
}

export function consumeQuotaAndSave(userId, type, payload, result, title) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const date = quotaDate();
    const now = new Date().toISOString();
    const limit = quotaLimit(user);
    db.prepare('INSERT OR IGNORE INTO daily_quotas (user_id, quota_date, used_count, quota_limit, updated_at) VALUES (?, ?, 0, ?, ?)')
      .run(userId, date, limit, now);
    db.prepare('UPDATE daily_quotas SET quota_limit = ? WHERE user_id = ? AND quota_date = ?').run(limit, userId, date);
    const quotaRow = db.prepare('SELECT * FROM daily_quotas WHERE user_id = ? AND quota_date = ?').get(userId, date);
    if (quotaRow.used_count >= limit) throw new QuotaExhaustedError();

    const id = crypto.randomUUID();
    db.prepare('INSERT INTO history (id, user_id, tool_type, title, input_json, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, userId, type, title, JSON.stringify(payload), JSON.stringify(result), now);
    db.prepare('UPDATE daily_quotas SET used_count = used_count + 1, updated_at = ? WHERE user_id = ? AND quota_date = ?').run(now, userId, date);
    const record = { id, toolType: type, title, input: payload, result, createdAt: now };
    const quota = getQuota(user);
    db.exec('COMMIT;');
    return { record, quota };
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }
}

export const quotaRouter = Router();
quotaRouter.use(optionalAuth, requireAuth);
quotaRouter.get('/', (req, res) => res.json({ quota: getQuota(req.user) }));
quotaRouter.get('/records', (req, res) => {
  const rows = db.prepare('SELECT * FROM daily_quotas WHERE user_id = ? ORDER BY quota_date DESC LIMIT 30').all(req.user.id);
  res.json({ items: rows.map((row) => ({ date: row.quota_date, used: row.used_count, limit: row.quota_limit, remaining: Math.max(0, row.quota_limit - row.used_count), updatedAt: row.updated_at })) });
});
