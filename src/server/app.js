import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { authRouter } from './auth.js';
import { historyRouter, toolsRouter } from './history.js';
import { quotaRouter } from './quota.js';
import { adminRouter, membershipRouter } from './membership.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: '墨稿AI', mode: 'prototype' });
});
app.use('/api/auth', authRouter);
app.use('/api/tools', toolsRouter);
app.use('/api/history', historyRouter);
app.use('/api/quota', quotaRouter);
app.use('/api/membership', membershipRouter);
app.use('/api/admin', adminRouter);
app.use('/api', (_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: '接口不存在' } });
});

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(root, 'dist')));
  app.get('/{*path}', (_req, res) => {
    res.sendFile(path.join(root, 'dist', 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'INVALID_JSON', message: '请求内容格式不正确' } });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: '提交内容过长' } });
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: '服务暂时不可用，请稍后重试' } });
});
