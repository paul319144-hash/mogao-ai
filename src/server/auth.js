import crypto from 'node:crypto';
import { Router } from 'express';
import { db, serializeUser } from './db.js';
import { createToken, hashPassword, hashToken, verifyPassword } from './security.js';

const COOKIE_NAME = 'mogao_session';
const SESSION_SECONDS = 7 * 24 * 60 * 60;

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: SESSION_SECONDS * 1000,
  };
}

function readCookie(req, name) {
  const cookies = req.headers.cookie?.split(';') || [];
  for (const item of cookies) {
    const [key, ...value] = item.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return null;
}

function setSession(res, userId) {
  const token = createToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_SECONDS * 1000);
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(hashToken(token), userId, expiresAt.toISOString(), now.toISOString());
  res.cookie(COOKIE_NAME, token, cookieOptions());
}

function clearSession(req, res) {
  const token = readCookie(req, COOKIE_NAME);
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

export function optionalAuth(req, _res, next) {
  const token = readCookie(req, COOKIE_NAME);
  if (!token) return next();
  const row = db.prepare(`
    SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `).get(hashToken(token), new Date().toISOString());
  if (row) req.user = row;
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: '请先登录后再继续' } });
  next();
}

export const authRouter = Router();
authRouter.use(optionalAuth);

authRouter.post('/register', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const displayName = String(req.body?.displayName || '').trim();
  const password = String(req.body?.password || '');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: { code: 'INVALID_EMAIL', message: '请输入有效的邮箱地址' } });
  }
  if (!displayName || displayName.length > 20) {
    return res.status(400).json({ error: { code: 'INVALID_NAME', message: '笔名需为 1—20 个字符' } });
  }
  if (password.length < 8 || password.length > 72 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return res.status(400).json({ error: { code: 'WEAK_PASSWORD', message: '密码需为 8—72 位，并同时包含字母和数字' } });
  }
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
    return res.status(409).json({ error: { code: 'EMAIL_EXISTS', message: '这个邮箱已注册，请直接登录' } });
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO users (id, email, display_name, password_hash, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, email, displayName, hashPassword(password), now, now);
  setSession(res, id);
  res.status(201).json({ user: serializeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)) });
});

authRouter.post('/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: '邮箱或密码不正确，请重试' } });
  }
  setSession(res, user.id);
  res.json({ user: serializeUser(user) });
});

authRouter.post('/logout', (req, res) => {
  clearSession(req, res);
  res.status(204).end();
});

authRouter.get('/me', (req, res) => {
  res.json({ user: serializeUser(req.user) });
});
