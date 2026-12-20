import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.DB_PATH = ':memory:';
const { app } = await import('../src/server/app.js');

test('账号模块：注册、会话、登录与退出', async (t) => {
  await t.test('拒绝无效邮箱和弱密码', async () => {
    const invalidEmail = await request(app).post('/api/auth/register').send({ email: 'bad', displayName: '作者', password: 'Pass12345' });
    assert.equal(invalidEmail.status, 400);
    assert.equal(invalidEmail.body.error.code, 'INVALID_EMAIL');

    const weakPassword = await request(app).post('/api/auth/register').send({ email: 'writer@test.cn', displayName: '作者', password: 'onlyletters' });
    assert.equal(weakPassword.status, 400);
    assert.equal(weakPassword.body.error.code, 'WEAK_PASSWORD');
  });

  await t.test('注册后签发 HttpOnly 会话且不泄露密码字段', async () => {
    const agent = request.agent(app);
    const registered = await agent.post('/api/auth/register').send({ email: 'Writer@Test.cn', displayName: '南山', password: 'Pass12345' });
    assert.equal(registered.status, 201);
    assert.equal(registered.body.user.email, 'writer@test.cn');
    assert.equal(registered.body.user.displayName, '南山');
    assert.equal(registered.body.user.password_hash, undefined);
    assert.match(registered.headers['set-cookie'][0], /HttpOnly/);
    assert.match(registered.headers['set-cookie'][0], /SameSite=Lax/);

    const me = await agent.get('/api/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, 'writer@test.cn');

    const duplicate = await request(app).post('/api/auth/register').send({ email: 'writer@test.cn', displayName: '另一人', password: 'Pass12345' });
    assert.equal(duplicate.status, 409);

    const loggedOut = await agent.post('/api/auth/logout');
    assert.equal(loggedOut.status, 204);
    const anonymous = await agent.get('/api/auth/me');
    assert.equal(anonymous.body.user, null);
  });

  await t.test('密码校验、演示账号和退出登录', async () => {
    const wrong = await request(app).post('/api/auth/login').send({ email: 'writer@test.cn', password: 'Wrong123' });
    assert.equal(wrong.status, 401);

    const agent = request.agent(app);
    const loggedIn = await agent.post('/api/auth/login').send({ email: 'writer@test.cn', password: 'Pass12345' });
    assert.equal(loggedIn.status, 200);
    assert.equal((await agent.get('/api/auth/me')).body.user.displayName, '南山');

    const demo = await request(app).post('/api/auth/login').send({ email: 'demo@mogao.cn', password: 'Demo123456' });
    assert.equal(demo.status, 200);
    assert.equal(demo.body.user.membership.status, 'free');

    await agent.post('/api/auth/logout');
    assert.equal((await agent.get('/api/auth/me')).body.user, null);
  });
});
