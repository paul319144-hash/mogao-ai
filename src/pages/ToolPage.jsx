import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Check, ChevronRight, Eraser, FlaskConical, History, LoaderCircle, LockKeyhole, Sparkles, WandSparkles } from 'lucide-react';
import { getTool, toolDefinitions } from '../data/tools';
import { toolSamples } from '../data/samples';
import { api } from '../lib/api';
import ToolResult from '../components/ToolResult';
import { useAuth } from '../context/AuthContext';

const emptyForm = { chapterTitle: '', content: '', profile: '', bookTitle: '', genre: '悬疑' };
const loadingMessages = {
  quality: ['正在梳理段落结构', '正在核对行为与因果', '正在整理修改建议'],
  polish: ['正在识别冗余表达', '正在保守调整句式', '正在复核原意与情节'],
  character: ['正在读取人物档案', '正在对照章节言行', '正在整理一致性建议'],
  synopsis: ['正在提炼故事主线', '正在组织三种表达方向', '正在复核题材与信息'],
};

export default function ToolPage() {
  const { type } = useParams();
  const location = useLocation();
  const { quota, updateQuota } = useAuth();
  const tool = getTool(type);
  const [form, setForm] = useState({ ...emptyForm, ...(toolSamples[type] || {}), ...location.state?.draft });
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const resultRef = useRef(null);

  useEffect(() => {
    setForm({ ...emptyForm, ...(toolSamples[type] || {}), ...location.state?.draft });
    setRecord(null);
    setError('');
  }, [type]);

  if (!tool) return <div className="placeholder-page"><h1>没有找到这个工具</h1><Link className="button button-secondary" to="/"><ArrowLeft size={16} /> 返回首页</Link></div>;

  const Icon = tool.icon;
  const contentLength = form.content.trim().length;

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    if (error) setError('');
  }

  function fillSample() {
    setForm({ ...emptyForm, ...toolSamples[type] });
    setRecord(null);
    setError('');
  }

  function clearForm() {
    setForm({ ...emptyForm });
    setRecord(null);
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (contentLength < tool.minLength || contentLength > tool.maxLength) {
      return setError(`正文需为 ${tool.minLength}—${tool.maxLength} 个字符，当前为 ${contentLength} 个字符`);
    }
    if (type === 'character' && form.profile.trim().length < 4) return setError('请填写人物档案，每行一位人物');
    if (type === 'synopsis' && !form.bookTitle.trim()) return setError('请填写作品书名');

    setSubmitting(true);
    setRecord(null);
    try {
      const [data] = await Promise.all([
        api(`/api/tools/${type}`, { method: 'POST', body: form }),
        new Promise((resolve) => window.setTimeout(resolve, 700)),
      ]);
      setRecord(data.record);
      if (data.quota) updateQuota(data.quota);
      window.setTimeout(() => {
        if (window.innerWidth < 900) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="tool-page page-enter">
      <div className="tool-navigation"><Link to="/" className="back-link"><ArrowLeft size={16} /> 首页</Link><nav>{toolDefinitions.map((item) => <NavLink key={item.type} to={`/tools/${item.type}`} className={({ isActive }) => isActive ? 'active' : ''}>{item.shortTitle}</NavLink>)}</nav></div>
      <div className="tool-page-title"><div className={`tool-title-icon tool-${tool.color}`}><Icon size={25} strokeWidth={1.6} /></div><div><span className="eyebrow">墨稿 · {tool.shortTitle}</span><h1>{tool.title}</h1><p>{tool.detail}</p></div><span className="simulation-badge"><FlaskConical size={13} /> 规则模拟</span></div>

      <div className="workbench">
        <section className="editor-panel">
          <div className="panel-heading"><div><span>01</span><h2>提交原稿</h2></div><button type="button" onClick={fillSample}><WandSparkles size={14} /> 填入示例</button></div>
          <form onSubmit={submit} className="tool-form">
            {type !== 'synopsis' && <label className="field"><span>章节标题 <small>选填</small></span><input maxLength={80} placeholder="例如：第十二章 · 雨夜重逢" value={form.chapterTitle} onChange={(e) => update('chapterTitle', e.target.value)} /></label>}
            {type === 'synopsis' && <div className="synopsis-fields"><label className="field"><span>作品书名</span><input maxLength={60} placeholder="输入小说书名" value={form.bookTitle} onChange={(e) => update('bookTitle', e.target.value)} required /></label><label className="field"><span>作品题材</span><select value={form.genre} onChange={(e) => update('genre', e.target.value)}>{['古言', '现言', '玄幻', '仙侠', '悬疑', '科幻', '历史', '现实', '其他'].map((genre) => <option key={genre}>{genre}</option>)}</select></label></div>}
            {type === 'character' && <label className="field"><span>人物档案 <small>每行一位人物</small></span><textarea className="profile-textarea" maxLength={5000} placeholder={'沈照：冷静克制，左撇子。\n林晚：谨慎，与沈照是旧友。'} value={form.profile} onChange={(e) => update('profile', e.target.value)} /><div className="field-help">建议包含性格、经历、关系、身体状态与惯常行为。</div></label>}
            <label className="field content-field"><span>{tool.inputLabel} <small>{contentLength} / {tool.maxLength}</small></span><textarea className="content-textarea" maxLength={tool.maxLength} placeholder={tool.placeholder} value={form.content} onChange={(e) => update('content', e.target.value)} /></label>
            <div className="editor-meta"><span><LockKeyhole size={13} /> 内容仅当前账号可见</span><button type="button" onClick={clearForm}><Eraser size={13} /> 清空</button></div>
            {error && <div className="form-error tool-error" role="alert"><AlertCircle size={16} />{error}</div>}
            {quota?.remaining === 0 && <div className="quota-exhausted"><AlertCircle size={16} /><span>今日额度已用完，明天 00:00 恢复。</span><Link to="/membership">查看会员方案</Link></div>}
            <div className="submit-row"><p>今日剩余 {quota?.remaining ?? '—'} / {quota?.limit ?? 2} 次 · 本次消耗 1 次<br /><span>结果将自动保存至历史记录</span></p><button className="button button-primary" disabled={submitting || quota?.remaining === 0}>{submitting ? <LoaderCircle className="rotating" size={18} /> : <Sparkles size={17} />}{submitting ? '正在处理…' : tool.action}<ChevronRight size={16} /></button></div>
          </form>
        </section>

        <section className="result-panel" ref={resultRef}>
          <div className="panel-heading"><div><span>02</span><h2>检查结果</h2></div>{record && <Link to={`/history/${record.id}`}><History size={14} /> 查看已存记录</Link>}</div>
          {!record && !submitting && <div className="result-empty"><div className="empty-document"><Icon size={31} strokeWidth={1.3} /><i /><i /><i /></div><h3>好建议，等待你的原稿</h3><p>提交内容后，这里会展示结构化的模拟结果。<br />你可以先填入示例，快速了解完整流程。</p><div className="empty-points"><span><Check size={14} /> 逐条说明问题依据</span><span><Check size={14} /> 提供可执行修改建议</span><span><Check size={14} /> 自动保存，随时回看</span></div></div>}
          {submitting && <div className="result-loading"><span className="analysis-orbit"><Icon size={27} /></span><h3>墨稿正在细读</h3><p>原型使用本地规则，不会向外部服务发送文稿。</p><div>{loadingMessages[type].map((message, index) => <span key={message} style={{ animationDelay: `${index * .22}s` }}><i />{message}</span>)}</div></div>}
          {record && <ToolResult record={record} />}
        </section>
      </div>
    </div>
  );
}
