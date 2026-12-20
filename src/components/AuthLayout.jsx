import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Feather, ShieldCheck } from 'lucide-react';
import Brand from './Brand';

export default function AuthLayout({ eyebrow, title, description, children, footer }) {
  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <Brand />
        <div className="auth-quote">
          <Feather size={28} strokeWidth={1.4} />
          <blockquote>“故事来自你，<br />墨稿只负责让它更清晰。”</blockquote>
          <p>专注中文长篇小说的创作辅助工具</p>
        </div>
        <div className="auth-features">
          <span><Check size={15} /> 每天 2 次免费体验</span>
          <span><ShieldCheck size={15} /> 独立空间，记录彼此隔离</span>
        </div>
      </aside>
      <main className="auth-main">
        <div className="auth-mobile-head"><Brand compact /><Link to="/" aria-label="返回首页"><ArrowLeft size={20} /></Link></div>
        <div className="auth-form-wrap">
          <Link to="/" className="auth-back"><ArrowLeft size={15} /> 返回首页</Link>
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p className="auth-description">{description}</p>
          {children}
          <div className="auth-footer">{footer}</div>
        </div>
      </main>
    </div>
  );
}
