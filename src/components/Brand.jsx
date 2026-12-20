import { Link } from 'react-router-dom';

export default function Brand({ compact = false }) {
  return (
    <Link to="/" className={`brand ${compact ? 'brand--compact' : ''}`} aria-label="墨稿AI首页">
      <span className="brand-seal" aria-hidden="true"><span>墨</span></span>
      <span className="brand-name">墨稿<span>AI</span></span>
      {!compact && <span className="brand-beta">创作 beta</span>}
    </Link>
  );
}
