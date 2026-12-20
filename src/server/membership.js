import crypto from 'node:crypto';
import { Router } from 'express';
import { db, serializeUser } from './db.js';
import { optionalAuth, requireAuth } from './auth.js';
import { plans, publicPlan } from './plans.js';
import { getQuota } from './quota.js';

function serializeOrder(row) {
  return {
    id: row.id, planCode: row.plan_code, planName: plans[row.plan_code]?.name || row.plan_code,
    periodMonths: row.period_months, amountFen: row.amount_fen, status: row.status,
    createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

export const membershipRouter = Router();
membershipRouter.get('/plans', (_req, res) => {
  res.json({ items: Object.values(plans).map(publicPlan), paymentMode: 'disabled' });
});

membershipRouter.post('/orders', optionalAuth, requireAuth, (req, res) => {
  const planCode = String(req.body?.planCode || '');
  const plan = plans[planCode];
  if (!plan || planCode === 'free') return res.status(400).json({ error: { code: 'INVALID_PLAN', message: '请选择有效的会员方案' } });
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  db.prepare('INSERT INTO membership_orders (id, user_id, plan_code, period_months, amount_fen, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, req.user.id, planCode, plan.periodMonths, plan.amountFen, 'pending', now, now);
  res.status(201).json({
    order: serializeOrder(db.prepare('SELECT * FROM membership_orders WHERE id = ? AND user_id = ?').get(id, req.user.id)),
    message: '模拟订单已创建，未发起支付，也不会自动开通会员。',
  });
});

membershipRouter.get('/orders', optionalAuth, requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM membership_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 30').all(req.user.id);
  res.json({ items: rows.map(serializeOrder), paymentMode: 'disabled' });
});

membershipRouter.post('/orders/:id/cancel', optionalAuth, requireAuth, (req, res) => {
  const order = db.prepare('SELECT * FROM membership_orders WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!order) return res.status(404).json({ error: { code: 'ORDER_NOT_FOUND', message: '订单不存在或不属于当前账号' } });
  if (order.status !== 'pending') return res.status(409).json({ error: { code: 'ORDER_NOT_PENDING', message: '只有待支付订单可以取消' } });
  const now = new Date().toISOString();
  db.prepare('UPDATE membership_orders SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?').run('cancelled', now, req.params.id, req.user.id);
  res.json({ order: serializeOrder({ ...order, status: 'cancelled', updated_at: now }) });
});

function validAdminSecret(req) {
  const configured = process.env.ADMIN_API_KEY;
  const provided = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!configured || !provided) return false;
  const expected = Buffer.from(configured);
  const actual = Buffer.from(provided);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function requireAdmin(req, res, next) {
  if (req.user?.role === 'admin' || validAdminSecret(req)) return next();
  res.status(403).json({ error: { code: 'ADMIN_REQUIRED', message: '需要管理员身份或服务端管理密钥' } });
}

export const adminRouter = Router();
adminRouter.use(optionalAuth, requireAdmin);
adminRouter.patch('/users/:id/membership', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: { code: 'USER_NOT_FOUND', message: '用户不存在' } });

  const status = req.body?.status ?? user.membership_status;
  const planCode = req.body?.planCode ?? user.membership_plan;
  if (!['free', 'active', 'expired'].includes(status)) return res.status(400).json({ error: { code: 'INVALID_STATUS', message: '会员状态无效' } });
  if (!plans[planCode] || (status === 'active' && planCode === 'free')) return res.status(400).json({ error: { code: 'INVALID_PLAN', message: '会员方案无效' } });

  let expiresAt = req.body?.expiresAt === undefined ? user.membership_expires_at : req.body?.expiresAt;
  if (status === 'free') expiresAt = null;
  if (status === 'active') {
    if (!expiresAt || Number.isNaN(Date.parse(expiresAt)) || new Date(expiresAt) <= new Date()) {
      return res.status(400).json({ error: { code: 'INVALID_EXPIRY', message: '生效会员必须提供未来的到期时间' } });
    }
    expiresAt = new Date(expiresAt).toISOString();
  }
  if (status === 'expired' && expiresAt && Number.isNaN(Date.parse(expiresAt))) {
    return res.status(400).json({ error: { code: 'INVALID_EXPIRY', message: '到期时间格式无效' } });
  }

  let override = user.daily_quota_override;
  if (req.body?.dailyQuota !== undefined) {
    if (req.body?.dailyQuota === null) override = null;
    else if (!Number.isInteger(req.body?.dailyQuota) || req.body?.dailyQuota < 0 || req.body?.dailyQuota > 10000) {
      return res.status(400).json({ error: { code: 'INVALID_QUOTA', message: '每日额度需为 0—10000 的整数或 null' } });
    } else override = req.body?.dailyQuota;
  }

  const finalPlan = status === 'free' ? 'free' : planCode;
  const now = new Date().toISOString();
  db.prepare('UPDATE users SET membership_status = ?, membership_plan = ?, membership_expires_at = ?, daily_quota_override = ?, updated_at = ? WHERE id = ?')
    .run(status, finalPlan, expiresAt, override, now, user.id);
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  res.json({ user: serializeUser(updated), quota: getQuota(updated) });
});
