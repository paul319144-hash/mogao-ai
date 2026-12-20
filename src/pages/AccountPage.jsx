import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, Clock3, Crown, LogOut, Mail, ShieldCheck, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export default function AccountPage() {
  const { user, quota, logout } = useAuth();
  const navigate = useNavigate();
  const [records, setRecords] = useState([]);
  const isMember = quota?.membership.active ?? (user.membership.status === 'active' && (!user.membership.expiresAt || new Date(user.membership.expiresAt) > new Date()));

  useEffect(() => {
    api('/api/quota/records').then((data) => setRecords(data.items)).catch(() => setRecords([]));
  }, []);

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <div className="account-page page-enter narrow-page">
      <div className="page-title"><span className="eyebrow">个人写作空间</span><h1>账号与额度</h1><p>管理你的账号信息、使用额度与会员状态。</p></div>
      <section className="profile-card">
        <div className="profile-avatar">{user.displayName.slice(0, 1)}</div>
        <div className="profile-info"><div><h2>{user.displayName}</h2><span className={`member-badge ${isMember ? 'is-member' : ''}`}><Crown size={13} />{isMember ? '墨稿会员' : '免费用户'}</span></div><p><Mail size={14} /> {user.email}</p></div>
        <button className="icon-text-button" onClick={handleLogout}><LogOut size={16} /> 退出登录</button>
      </section>
      <div className="account-grid">
        <section className="account-quota-card"><div className="card-heading"><span><Zap size={18} /> 今日额度</span><small>每日 00:00 恢复</small></div><div className="account-quota-value"><strong>{quota?.remaining ?? '—'}</strong><span>/ {quota?.limit ?? 2} 次可用</span></div><div className="quota-track"><i style={{ width: `${quota ? quota.limit ? Math.max(0, quota.remaining / quota.limit * 100) : 0 : 0}%` }} /></div><p>{quota ? `今日已使用 ${quota.used} 次，${quota.resetLabel}。` : '正在读取今日额度…'}</p></section>
        <section className="membership-status-card"><div className="card-heading"><span><Crown size={18} /> 会员状态</span><small>{isMember ? '生效中' : '未开通'}</small></div><dl><div><dt>当前身份</dt><dd>{isMember ? '墨稿会员' : '免费用户'}</dd></div><div><dt>会员方案</dt><dd>{quota?.membership.name || (user.membership.plan === 'free' ? '免费版' : user.membership.plan)}</dd></div><div><dt>到期时间</dt><dd>{quota?.membership.active ? new Date(quota.membership.expiresAt).toLocaleDateString('zh-CN') : '—'}</dd></div></dl><Link to="/membership">查看会员方案 <ArrowRight size={15} /></Link></section>
      </div>
      {records.length > 0 && <section className="quota-records"><div className="section-heading compact"><div><span className="eyebrow">按日记录</span><h2>额度使用明细</h2></div><span>最近 {records.length} 天</span></div><div className="quota-record-table"><div className="quota-record-head"><span>日期</span><span>已使用</span><span>当日上限</span><span>剩余</span></div>{records.slice(0, 7).map((record) => <div key={record.date}><time>{record.date}</time><span>{record.used} 次</span><span>{record.limit} 次</span><strong>{record.remaining} 次</strong></div>)}</div></section>}
      <section className="account-links"><Link to="/history"><span><Clock3 size={19} /><span><strong>我的创作记录</strong><small>仅当前账号可以读取</small></span></span><ArrowRight size={17} /></Link><div><span><ShieldCheck size={19} /><span><strong>数据独立存储</strong><small>所有历史接口均校验服务端登录身份</small></span></span><span className="secure-label">已保护</span></div><div><span><CalendarDays size={19} /><span><strong>加入时间</strong><small>{new Date(user.createdAt).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })}</small></span></span></div></section>
    </div>
  );
}
