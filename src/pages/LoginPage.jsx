import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, FlaskConical } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const requestedNext = searchParams.get('next');
  const next = requestedNext?.startsWith('/') && !requestedNext.startsWith('//') ? requestedNext : '/';

  if (!loading && user) return <Navigate to={next} replace />;

  async function submit(credentials = form) {
    setError('');
    setSubmitting(true);
    try {
      await login(credentials);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="欢迎回来"
      title="接着写你的故事"
      description="登录后，继续使用创作工具并查看自己的历史记录。"
      footer={<>还没有账号？<Link to={`/register${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`}>免费注册 <ArrowRight size={14} /></Link></>}
    >
      <form className="auth-form" onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <label className="field"><span>邮箱</span><input type="email" autoComplete="email" placeholder="name@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
        <label className="field"><span>密码</span><div className="password-input"><input type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="输入你的密码" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? '隐藏密码' : '显示密码'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="button button-primary auth-submit" disabled={submitting}>{submitting ? <span className="loading-spinner light" /> : <>登录写作空间 <ArrowRight size={17} /></>}</button>
      </form>
      <div className="auth-divider"><span>或</span></div>
      <button className="demo-login" disabled={submitting} onClick={() => submit({ email: 'demo@mogao.cn', password: 'Demo123456' })}><FlaskConical size={18} /><span><strong>使用演示账号</strong><small>无需注册，直接体验完整原型</small></span><ArrowRight size={17} /></button>
      <p className="demo-credential">演示邮箱 demo@mogao.cn · 密码 Demo123456</p>
    </AuthLayout>
  );
}
