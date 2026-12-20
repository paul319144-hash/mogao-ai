import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check, Feather, ShieldCheck, Zap, Clock3, Crown } from 'lucide-react';
import { toolDefinitions } from '../data/tools';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export default function HomePage() {
  const { user, quota } = useAuth();
  const [recent, setRecent] = useState([]);
  const isMember = Boolean(quota?.membership.active);
  const quotaLimit = quota?.limit ?? 2;
  const quotaRemaining = user ? (quota?.remaining ?? '—') : 2;

  useEffect(() => {
    let active = true;
    if (!user) { setRecent([]); return () => { active = false; }; }
    api('/api/history?limit=3').then((data) => { if (active) setRecent(data.items); }).catch(() => { if (active) setRecent([]); });
    return () => { active = false; };
  }, [user]);
  return (
    <div className="home-page page-enter">
      <section className="home-topline">
        <div>
          <span className="date-label">墨稿写作空间</span>
          <h2>今天，也把故事写好。</h2>
        </div>
        <div className="home-status-links">
          <Link to={user ? '/membership' : '/login'} className={`membership-pill ${isMember ? 'is-member' : ''}`} title={isMember ? `有效期至 ${new Date(quota.membership.expiresAt).toLocaleDateString('zh-CN')}` : undefined}>
            <Crown size={14} /><span>{isMember ? quota.membership.name : (user ? '免费用户' : '登录后查看')}</span>
          </Link>
          <Link to={user ? '/account' : '/login'} className="quota-pill" aria-label={`今日剩余额度 ${quotaRemaining} 次`}><Zap size={15} /><span>{isMember ? '会员额度' : '免费额度'}</span><strong>{quotaRemaining}</strong><span>/ {quotaLimit} 次</span></Link>
        </div>
      </section>

      <section className="hero-panel">
        <div className="hero-copy">
          <span className="eyebrow"><span className="tiny-line" /> 墨稿AI · 中文长篇小说创作助手</span>
          <h1>让每一章，<br /><em>经得起细读。</em></h1>
          <p>墨稿AI是专注中文网文的创作助手，从章节逻辑、文字表达到人物设定，帮助你把故事写得更清晰。</p>
          <div className="hero-actions">
            <Link className="button button-primary" to="/tools/quality">检查我的章节 <ArrowRight size={18} /></Link>
            <a className="text-link" href="#tools">浏览创作工具 <ArrowUpRight size={16} /></a>
          </div>
          <div className="hero-assurances">
            <span><ShieldCheck size={15} /> 作品仅自己可见</span>
            <span><Check size={15} /> 保留作者原意</span>
          </div>
        </div>
        <div className="manuscript-wrap" aria-label="章节检查示意">
          <div className="manuscript-shadow" />
          <div className="manuscript-card">
            <div className="manuscript-head">
              <div><span>第十二章</span><strong>雨夜重逢</strong></div>
              <span className="draft-badge">草稿 03</span>
            </div>
            <div className="manuscript-body">
              <p>雨是在黄昏时落下来的。</p>
              <p>沈照推开旧书店的门，风铃没有响。他看见柜台后的那个人，脚步忽然停住。</p>
              <p className="marked-line">「你怎么会在这里？」他问，声音比想象中平静。<span className="annotation-dot">1</span></p>
              <p>窗外有车驶过，灯光短暂地照亮她的侧脸。</p>
            </div>
            <div className="editor-note">
              <span className="note-number">01</span>
              <div><strong>行为动机可以再清晰一些</strong><p>“平静”与重逢的语境存在反差，建议补充一个细微动作，让人物情绪更可信。</p></div>
            </div>
            <div className="manuscript-foot"><span><Feather size={14} /> 墨稿模拟检查结果</span><span>共 1 条建议</span></div>
          </div>
          <div className="floating-score"><span>章节评分</span><strong>86<small>/100</small></strong><i>+12</i></div>
        </div>
      </section>

      <section className="tools-section" id="tools">
        <div className="section-heading">
          <div><span className="eyebrow">创作工具</span><h2>四种方式，打磨你的故事</h2></div>
          <span className="section-note">每一次修改，都有据可循</span>
        </div>
        <div className="tool-grid">
          {toolDefinitions.map(({ type, homeTitle, description, icon: Icon, color }, index) => (
            <Link to={`/tools/${type}`} className={`tool-card tool-${color}`} key={type} aria-label={`${homeTitle}，立即使用`}>
              <div className="tool-card-top"><span className="tool-icon"><Icon size={23} strokeWidth={1.65} /></span><span className="tool-index">0{index + 1}</span></div>
              <h3>{homeTitle}</h3>
              <p>{description}</p>
              <span className="tool-link">立即使用 <ArrowUpRight size={17} /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="home-lower-grid">
        <div className="recent-panel">
          <div className="section-heading compact"><div><span className="eyebrow">创作足迹</span><h2>最近使用</h2></div><Clock3 size={20} /></div>
          {user && recent.length > 0 ? <div className="home-recent-list">{recent.map((record) => { const tool = toolDefinitions.find((item) => item.type === record.toolType); const Icon = tool.icon; return <Link to={`/history/${record.id}`} key={record.id}><span className={`home-recent-icon tool-${tool.color}`}><Icon size={17} /></span><div><strong>{record.title}</strong><small>{tool.shortTitle} · {new Date(record.createdAt).toLocaleDateString('zh-CN')}</small></div><ArrowUpRight size={15} /></Link>; })}</div> : <div className="empty-history"><span><Feather size={24} /></span><div><strong>{user ? `${user.displayName}，欢迎回来` : '你的下一稿，从这里开始'}</strong><p>{user ? '完成一次工具检查后即可在这里查看。' : '登录后可查看只属于自己的创作记录。'}</p></div><Link to={user ? '/history' : '/login'}>{user ? '查看记录' : '去登录'} <ArrowRight size={15} /></Link></div>}
        </div>
        <div className="quota-panel">
          <span className="eyebrow">{quota?.membership.active ? quota.membership.name : '免费体验'}</span>
          <div className="quota-number"><strong>{quotaRemaining}</strong><span>次 / 今日可用</span></div>
          <p>{user && quota ? `今日已用 ${quota.used} 次，每日上限 ${quota.limit} 次。` : '四项工具通用，每日零点恢复。'}<br />{isMember ? `${quota.membership.name}生效中，感谢你的支持。` : '让好工具先帮到你，再考虑是否升级。'}</p>
          <Link to={user ? '/account' : '/register'}>{user ? '查看我的额度' : '免费创建账号'} <ArrowRight size={16} /></Link>
        </div>
      </section>
      <footer className="page-footer"><span>墨稿AI · 中文创作者的第二双眼睛</span><span>当前为功能原型，分析结果由规则模拟生成</span></footer>
    </div>
  );
}
