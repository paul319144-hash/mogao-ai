import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.DB_PATH = ':memory:';
const [{ app }, { db }, { toolSamples }] = await Promise.all([
  import('../src/server/app.js'),
  import('../src/server/db.js'),
  import('../src/data/samples.js'),
]);

test('创作工具与历史隔离', async (t) => {
  const author = request.agent(app);
  const stranger = request.agent(app);
  await author.post('/api/auth/register').send({ email: 'author@test.cn', displayName: '作者甲', password: 'Pass12345' }).expect(201);
  await stranger.post('/api/auth/register').send({ email: 'stranger@test.cn', displayName: '作者乙', password: 'Pass12345' }).expect(201);
  db.prepare("UPDATE users SET membership_status = 'active', membership_plan = 'monthly', membership_expires_at = ? WHERE email = 'author@test.cn'")
    .run(new Date(Date.now() + 86400000 * 30).toISOString());

  const ids = {};
  await t.test('未登录不能调用工具或读取历史', async () => {
    const toolResponse = await request(app).post('/api/tools/quality').send(toolSamples.quality);
    assert.equal(toolResponse.status, 401);
    const historyResponse = await request(app).get('/api/history');
    assert.equal(historyResponse.status, 401);
  });

  await t.test('章节检查返回评分、分类问题和建议', async () => {
    const response = await author.post('/api/tools/quality').send(toolSamples.quality);
    assert.equal(response.status, 201);
    assert.equal(response.body.record.toolType, 'quality');
    assert.ok(response.body.record.result.score >= 60);
    assert.ok(response.body.record.result.issues.length >= 3);
    assert.ok(response.body.record.result.issues.every((issue) => issue.suggestion));
    ids.quality = response.body.record.id;
  });

  await t.test('润色保留人物与事件，且输出修改依据', async () => {
    const response = await author.post('/api/tools/polish').send(toolSamples.polish);
    assert.equal(response.status, 201);
    const result = response.body.record.result;
    assert.ok(result.polishedText.includes('陈默'));
    assert.ok(result.polishedText.includes('旧伞'));
    assert.ok(result.changes.length > 0);
    assert.equal(result.preserved.length, 4);
    ids.polish = response.body.record.id;
  });

  await t.test('人物检查解析档案并提示涉水矛盾', async () => {
    const response = await author.post('/api/tools/character').send(toolSamples.character);
    assert.equal(response.status, 201);
    assert.equal(response.body.record.result.characters.length, 3);
    assert.ok(response.body.record.result.conflicts.some((item) => item.character === '沈照' && item.severity === 'high'));
    ids.character = response.body.record.id;
  });

  await t.test('简介优化返回三个不同版本', async () => {
    const response = await author.post('/api/tools/synopsis').send(toolSamples.synopsis);
    assert.equal(response.status, 201);
    const versions = response.body.record.result.versions;
    assert.equal(versions.length, 3);
    assert.equal(new Set(versions.map((item) => item.text)).size, 3);
    assert.ok(versions.every((item) => item.text.includes('雾港来信') || item.style === '出版凝练版'));
    ids.synopsis = response.body.record.id;
  });

  await t.test('输入校验和历史分类查询', async () => {
    const short = await author.post('/api/tools/quality').send({ content: '太短' });
    assert.equal(short.status, 400);
    assert.equal(short.body.error.code, 'INVALID_CONTENT');
    const unknown = await author.post('/api/tools/unknown').send({ content: '未知工具' });
    assert.equal(unknown.status, 404);
    const list = await author.get('/api/history?type=quality');
    assert.equal(list.status, 200);
    assert.equal(list.body.total, 1);
    assert.equal(list.body.items[0].id, ids.quality);
  });

  await t.test('另一用户不能读、改、删作者甲的历史', async () => {
    const strangerList = await stranger.get('/api/history');
    assert.equal(strangerList.status, 200);
    assert.equal(strangerList.body.total, 0);
    const read = await stranger.get(`/api/history/${ids.quality}`);
    assert.equal(read.status, 404);
    const remove = await stranger.delete(`/api/history/${ids.quality}`);
    assert.equal(remove.status, 404);
    const ownerRead = await author.get(`/api/history/${ids.quality}`);
    assert.equal(ownerRead.status, 200);
  });

  await t.test('作者可以删除自己的记录', async () => {
    const removed = await author.delete(`/api/history/${ids.polish}`);
    assert.equal(removed.status, 204);
    assert.equal((await author.get(`/api/history/${ids.polish}`)).status, 404);
  });
});
