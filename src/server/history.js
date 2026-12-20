import { Router } from 'express';
import { db } from './db.js';
import { optionalAuth, requireAuth } from './auth.js';
import { runMockTool } from './mockEngine.js';
import { consumeQuotaAndSave, QuotaExhaustedError } from './quota.js';

const toolTypes = new Set(['quality', 'polish', 'character', 'synopsis']);
const genres = new Set(['古言', '现言', '玄幻', '仙侠', '悬疑', '科幻', '历史', '现实', '其他']);

function parseRecord(row) {
  if (!row) return null;
  return {
    id: row.id,
    toolType: row.tool_type,
    title: row.title,
    input: JSON.parse(row.input_json),
    result: JSON.parse(row.result_json),
    createdAt: row.created_at,
  };
}

function validatePayload(type, body) {
  const content = String(body.content || '').trim();
  const chapterTitle = String(body.chapterTitle || '').trim().slice(0, 80);
  const minimum = type === 'polish' ? 10 : type === 'synopsis' ? 20 : 30;
  const maximum = type === 'synopsis' ? 5000 : 20000;
  if (content.length < minimum || content.length > maximum) {
    return { error: `内容需为 ${minimum}—${maximum} 个字符，当前为 ${content.length} 个字符` };
  }
  if (type === 'character') {
    const profile = String(body.profile || '').trim();
    if (profile.length < 4 || profile.length > 5000) return { error: '人物档案需为 4—5000 个字符' };
    return { payload: { content, chapterTitle, profile } };
  }
  if (type === 'synopsis') {
    const bookTitle = String(body.bookTitle || '').trim();
    const genre = String(body.genre || '').trim();
    if (!bookTitle || bookTitle.length > 60) return { error: '书名需为 1—60 个字符' };
    if (!genres.has(genre)) return { error: '请选择有效的作品题材' };
    return { payload: { content, bookTitle, genre } };
  }
  return { payload: { content, chapterTitle } };
}

function defaultTitle(type, payload) {
  if (type === 'synopsis') return `《${payload.bookTitle}》简介方案`;
  if (payload.chapterTitle) return payload.chapterTitle;
  return `${payload.content.replace(/\s+/g, ' ').slice(0, 18)}${payload.content.length > 18 ? '…' : ''}`;
}

export const toolsRouter = Router();
toolsRouter.use(optionalAuth);
toolsRouter.post('/:type', requireAuth, (req, res) => {
  const { type } = req.params;
  if (!toolTypes.has(type)) return res.status(404).json({ error: { code: 'TOOL_NOT_FOUND', message: '创作工具不存在' } });
  const validated = validatePayload(type, req.body || {});
  if (validated.error) return res.status(400).json({ error: { code: 'INVALID_CONTENT', message: validated.error } });

  const result = runMockTool(type, validated.payload);
  try {
    const { record, quota } = consumeQuotaAndSave(req.user.id, type, validated.payload, result, defaultTitle(type, validated.payload));
    res.status(201).json({ record, quota });
  } catch (error) {
    if (error instanceof QuotaExhaustedError) {
      return res.status(429).json({ error: { code: 'QUOTA_EXHAUSTED', message: '今日额度已用完，明天 00:00 恢复；也可查看会员方案' } });
    }
    throw error;
  }
});

export const historyRouter = Router();
historyRouter.use(optionalAuth, requireAuth);
historyRouter.get('/', (req, res) => {
  const type = String(req.query.type || '');
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 50);
  const offset = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);
  const whereType = toolTypes.has(type) ? 'AND tool_type = ?' : '';
  const params = toolTypes.has(type) ? [req.user.id, type] : [req.user.id];
  const total = db.prepare(`SELECT COUNT(*) AS count FROM history WHERE user_id = ? ${whereType}`).get(...params).count;
  const rows = db.prepare(`SELECT * FROM history WHERE user_id = ? ${whereType} ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(...params, limit, offset);
  res.json({ items: rows.map(parseRecord), total, limit, offset });
});

historyRouter.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM history WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: { code: 'HISTORY_NOT_FOUND', message: '记录不存在或不属于当前账号' } });
  res.json({ record: parseRecord(row) });
});

historyRouter.delete('/:id', (req, res) => {
  const result = db.prepare('DELETE FROM history WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  if (!result.changes) return res.status(404).json({ error: { code: 'HISTORY_NOT_FOUND', message: '记录不存在或不属于当前账号' } });
  res.status(204).end();
});
