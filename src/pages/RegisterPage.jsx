import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { user, loading, register } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ displayName: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const requestedNext = searchParams.get('next');
  const next = requestedNext?.startsWith('/') && !requestedNext.startsWith('//') ? requestedNext : '/';

  if (!loading && user) return <Navigate to={next} replace />;

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      return setError('密码需至少 8 位，并同时包含字母和数字');
    }
    setSubmitting(true);
    try {
      await register(form);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="创建写作空间"
      title="为好故事，留个位置"
      description="免费注册，每天获得 2 次工具额度。你的作品与记录仅自己可见。"
      footer={<>已经有账号？<Link to={`/login${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`}>直接登录 <ArrowRight size={14} /></Link></>}
    >
      <form className="auth-form" onSubmit={submit}>
        <label className="field"><span>你的笔名</span><input autoComplete="nickname" maxLength={20} placeholder="如何称呼你" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} required /></label>
        <label className="field"><span>邮箱</span><input type="email" autoComplete="email" placeholder="name@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
        <label className="field"><span>设置密码</span><div className="password-input"><input type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="至少 8 位，包含字母和数字" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? '隐藏密码' : '显示密码'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="button button-primary auth-submit" disabled={submitting}>{submitting ? <span className="loading-spinner light" /> : <>免费创建账号 <ArrowRight size={17} /></>}</button>
        <p className="form-agreement">注册即表示你同意仅上传拥有合法权利的内容。<br />当前为原型环境，请勿使用真实敏感信息。</p>
      </form>
    </AuthLayout>
  );
}
