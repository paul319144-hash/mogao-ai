import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.DB_PATH = ':memory:';
process.env.ADMIN_API_KEY = 'test-admin-secret';
const [{ app }, { toolSamples }] = await Promise.all([
  import('../src/server/app.js'),
  import('../src/data/samples.js'),
]);

test('额度、模拟订单与会员期限管理', async (t) => {
  const user = request.agent(app);
  const other = request.agent(app);
  const registration = await user.post('/api/auth/register').send({ email: 'quota@test.cn', displayName: '额度作者', password: 'Pass12345' }).expect(201);
  const userId = registration.body.user.id;
  await other.post('/api/auth/register').send({ email: 'other@test.cn', displayName: '另一作者', password: 'Pass12345' }).expect(201);

  await t.test('免费用户每天两次，客户端不能篡改额度', async () => {
    const initial = await user.get('/api/quota');
    assert.equal(initial.status, 200);
    assert.equal(initial.body.quota.limit, 2);
    assert.equal(initial.body.quota.remaining, 2);
    assert.match(initial.body.quota.date, /^\d{4}-\d{2}-\d{2}$/);

    const first = await user.post('/api/tools/quality').send({ ...toolSamples.quality, dailyQuota: 9999 });
    assert.equal(first.status, 201);
    assert.equal(first.body.quota.used, 1);
    assert.equal(first.body.quota.remaining, 1);
    const second = await user.post('/api/tools/polish').send(toolSamples.polish);
    assert.equal(second.status, 201);
    assert.equal(second.body.quota.used, 2);
    assert.equal(second.body.quota.remaining, 0);

    const exhausted = await user.post('/api/tools/quality').send(toolSamples.quality);
    assert.equal(exhausted.status, 429);
    assert.equal(exhausted.body.error.code, 'QUOTA_EXHAUSTED');
    assert.equal((await user.get('/api/history')).body.total, 2);
    const records = await user.get('/api/quota/records');
    assert.equal(records.body.items[0].used, 2);
    assert.equal(records.body.items[0].limit, 2);
    assert.equal((await other.get('/api/quota')).body.quota.used, 0);
  });

  let orderId;
  await t.test('模拟订单使用服务端价格且不会开通会员', async () => {
    const publicPlans = await request(app).get('/api/membership/plans');
    assert.equal(publicPlans.status, 200);
    assert.equal(publicPlans.body.paymentMode, 'disabled');

    const created = await user.post('/api/membership/orders').send({ planCode: 'monthly', amountFen: 1, periodMonths: 99 });
    assert.equal(created.status, 201);
    assert.equal(created.body.order.amountFen, 2500);
    assert.equal(created.body.order.periodMonths, 1);
    assert.equal(created.body.order.status, 'pending');
    orderId = created.body.order.id;
    assert.equal((await user.get('/api/auth/me')).body.user.membership.status, 'free');
  });

  await t.test('订单按用户隔离且只能取消待支付订单', async () => {
    const strangerCancel = await other.post(`/api/membership/orders/${orderId}/cancel`);
    assert.equal(strangerCancel.status, 404);
    assert.equal((await other.get('/api/membership/orders')).body.items.length, 0);
    const cancelled = await user.post(`/api/membership/orders/${orderId}/cancel`);
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.order.status, 'cancelled');
    assert.equal((await user.post(`/api/membership/orders/${orderId}/cancel`)).status, 409);
  });

  await t.test('后台可设置会员期限和额度，普通调用被拒绝', async () => {
    const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
    const denied = await request(app).patch(`/api/admin/users/${userId}/membership`).send({ status: 'active', planCode: 'monthly', expiresAt });
    assert.equal(denied.status, 403);

    const updated = await request(app).patch(`/api/admin/users/${userId}/membership`)
      .set('Authorization', 'Bearer test-admin-secret')
      .send({ status: 'active', planCode: 'monthly', expiresAt, dailyQuota: 5 });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.user.membership.status, 'active');
    assert.equal(updated.body.user.membership.expiresAt, expiresAt);
    assert.equal(updated.body.quota.limit, 5);
    assert.equal(updated.body.quota.used, 2);
    assert.equal(updated.body.quota.remaining, 3);

    const third = await user.post('/api/tools/quality').send(toolSamples.quality);
    assert.equal(third.status, 201);
    assert.equal(third.body.quota.used, 3);
    assert.equal(third.body.quota.remaining, 2);
  });

  await t.test('到期后恢复每天两次的免费额度，并校验后台输入', async () => {
    const expired = await request(app).patch(`/api/admin/users/${userId}/membership`)
      .set('Authorization', 'Bearer test-admin-secret')
      .send({ status: 'expired', planCode: 'monthly', expiresAt: new Date(Date.now() - 86400000).toISOString() });
    assert.equal(expired.status, 200);
    assert.equal(expired.body.quota.limit, 2);
    assert.equal(expired.body.quota.remaining, 0);
    assert.equal((await user.post('/api/tools/quality').send(toolSamples.quality)).status, 429);

    const invalidExpiry = await request(app).patch(`/api/admin/users/${userId}/membership`)
      .set('Authorization', 'Bearer test-admin-secret')
      .send({ status: 'active', planCode: 'monthly', expiresAt: 'not-a-date' });
    assert.equal(invalidExpiry.status, 400);
    assert.equal(invalidExpiry.body.error.code, 'INVALID_EXPIRY');
  });
});
