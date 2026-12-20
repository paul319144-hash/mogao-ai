import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, CircleAlert, Clock3, Crown, FileCheck2, FlaskConical, LoaderCircle, ShieldCheck, Sparkles, XCircle } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function MembershipPage() {
  const { user, quota, refreshQuota } = useAuth();
  const navigate = useNavigate();
  const [plans, setPlans] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState('');
  const [cancelling, setCancelling] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/api/membership/plans'), user ? api('/api/membership/orders') : Promise.resolve({ items: [] })])
      .then(([planData, orderData]) => { setPlans(planData.items); setOrders(orderData.items); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [user]);

  async function createOrder(planCode) {
    if (!user) return navigate(`/login?next=${encodeURIComponent('/membership')}`);
    setCreating(planCode);
    setError('');
    setMessage('');
    try {
      const data = await api('/api/membership/orders', { method: 'POST', body: { planCode } });
      setOrders((current) => [data.order, ...current]);
      setMessage(data.message);
      await refreshQuota();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating('');
    }
  }

  async function cancelOrder(id) {
    setCancelling(id);
    setError('');
    try {
      const data = await api(`/api/membership/orders/${id}/cancel`, { method: 'POST' });
      setOrders((current) => current.map((item) => item.id === id ? data.order : item));
      setMessage('模拟订单已取消，账号状态没有发生变化。');
    } catch (err) {
      setError(err.message);
    } finally {
      setCancelling('');
    }
  }

  return <div className="membership-page page-enter narrow-page">
    <header className="membership-hero"><span className="membership-symbol"><Crown size={28} strokeWidth={1.4} /></span><span className="eyebrow">墨稿会员</span><h1>把更多时间，<br />留给故事本身。</h1><p>稳定的每日额度，完整保存每一次推敲。<br />不改动你的文字主权，只提供更多创作余量。</p>{quota?.membership.active && <div className="current-membership"><Sparkles size={16} /><span>当前为{quota.membership.name}，有效期至 {new Date(quota.membership.expiresAt).toLocaleDateString('zh-CN')}</span></div>}</header>
    <div className="payment-notice"><FlaskConical size={18} /><div><strong>当前为会员流程原型</strong><p>仅创建模拟订单，不接入支付，也不会自动变更会员状态。真实开通需由后台管理。</p></div></div>
    {error && <div className="form-error">{error}</div>}
    {message && <div className="form-success" role="status"><Check size={16} />{message}</div>}
    {loading ? <div className="page-loading"><span className="loading-spinner" /><p>正在读取会员方案…</p></div> : <section className="plan-grid">{plans.map((plan) => {
      const current = quota?.membership.code === plan.code;
      return <article className={`plan-card ${plan.code === 'monthly' ? 'featured' : ''}`} key={plan.code}>
        {plan.code === 'monthly' && <span className="plan-recommend">推荐方案</span>}
        <div className="plan-head"><span>{plan.code === 'free' ? '基础体验' : '会员方案'}</span>{current && <small><Check size={12} /> 当前方案</small>}</div>
        <h2>{plan.name}</h2><p>{plan.description}</p>
        <div className="plan-price">{plan.amountFen ? <><span>¥</span><strong>{plan.amountFen / 100}</strong><small>/ {plan.periodMonths * 30} 天</small></> : <><strong>0</strong><small>永久免费</small></>}</div>
        <div className="plan-quota"><strong>{plan.dailyQuota}</strong><span>次 / 每天</span></div>
        <ul>{plan.features.map((feature) => <li key={feature}><Check size={14} />{feature}</li>)}</ul>
        {plan.code === 'free' ? <button className="button button-secondary" disabled>{current ? '当前免费方案' : '免费方案'}</button> : <button className={`button ${plan.code === 'monthly' ? 'button-primary' : 'button-secondary'}`} disabled={creating === plan.code} onClick={() => createOrder(plan.code)}>{creating === plan.code ? <LoaderCircle className="rotating" size={17} /> : <FileCheck2 size={16} />}{user ? '创建模拟订单' : '登录后体验订单流程'}<ArrowRight size={15} /></button>}
      </article>;
    })}</section>}
    <section className="membership-principles"><div><ShieldCheck size={20} /><span><strong>不接入真实支付</strong><p>订单仅用于展示数据结构</p></span></div><div><Clock3 size={20} /><span><strong>期限由后台管理</strong><p>到期后自动恢复免费额度</p></span></div><div><FileCheck2 size={20} /><span><strong>订单只属于本人</strong><p>不能查看或取消他人订单</p></span></div></section>
    {user && orders.length > 0 && <section className="order-section"><div className="section-heading compact"><div><span className="eyebrow">订单接口演示</span><h2>我的模拟订单</h2></div><span className="order-count">{orders.length} 笔</span></div><div className="order-list">{orders.map((order) => <article key={order.id}><div><strong>{order.planName}</strong><span>订单号 {order.id.slice(0, 8).toUpperCase()}</span></div><div><strong>¥{(order.amountFen / 100).toFixed(2)}</strong><span>{new Date(order.createdAt).toLocaleDateString('zh-CN')}</span></div><span className={`order-status status-${order.status}`}>{order.status === 'pending' ? '待支付（模拟）' : order.status === 'cancelled' ? '已取消' : '已支付'}</span>{order.status === 'pending' && <button disabled={cancelling === order.id} onClick={() => cancelOrder(order.id)}>{cancelling === order.id ? <LoaderCircle className="rotating" size={13} /> : <XCircle size={13} />}取消</button>}</article>)}</div></section>}
    <div className="membership-footnote"><CircleAlert size={14} /> 会员服务尚未商业化，页面价格仅用于原型展示，不构成真实销售要约。</div>
  </div>;
}
