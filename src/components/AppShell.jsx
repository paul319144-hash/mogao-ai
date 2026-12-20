import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { House, PanelsTopLeft, Clock3, CircleUserRound, ArrowUpRight } from 'lucide-react';
import Brand from './Brand';

const navigation = [
  { to: '/', label: '首页', icon: House, end: true },
  { to: '/tools/quality', label: '创作工具', icon: PanelsTopLeft, matchPrefix: '/tools/' },
  { to: '/history', label: '历史记录', icon: Clock3 },
  { to: '/account', label: '我的', icon: CircleUserRound },
];

export default function AppShell() {
  const { pathname } = useLocation();
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <nav className="side-nav" aria-label="主导航">
          <span className="nav-caption">写作空间</span>
          {navigation.slice(0, 3).map(({ to, label, icon: Icon, end, matchPrefix }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item ${isActive || (matchPrefix && pathname.startsWith(matchPrefix)) ? 'active' : ''}`}>
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="member-note">
            <span className="eyebrow">墨稿会员</span>
            <strong>为长篇创作留足余量</strong>
            <p>更高每日额度，完整保留每一次修改。</p>
            <Link to="/membership">了解会员 <ArrowUpRight size={15} /></Link>
          </div>
          <NavLink to="/account" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <CircleUserRound size={19} strokeWidth={1.8} />
            <span>账号与额度</span>
          </NavLink>
        </div>
      </aside>
      <div className="workspace">
        <header className="mobile-header">
          <Brand compact />
          <Link to="/account" className="header-account" aria-label="账号与额度">
            <CircleUserRound size={22} />
          </Link>
        </header>
        <main className="main-content"><Outlet /></main>
      </div>
      <nav className="bottom-nav" aria-label="移动端主导航">
        {navigation.map(({ to, label, icon: Icon, end, matchPrefix }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `bottom-nav-item ${isActive || (matchPrefix && pathname.startsWith(matchPrefix)) ? 'active' : ''}`}>
            <Icon size={21} strokeWidth={1.8} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
